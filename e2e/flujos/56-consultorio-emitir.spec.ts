/**
 * Flujo 56 · Cierre del Consultorio: lo que la consulta avisa antes de emitir. La orden vacía no pregunta por el diagnóstico, la constancia
 * guarda su llegada y su salida, y sin la Agenda no se ofrece abrir la cita. Datos FICTICIOS.
 */
import { expect, test, type Page } from '@playwright/test';
import { entrar, hoy, sesion, type Sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
/** Las citas de cada prueba van a la papelera al terminar: nadie se queda esperando en la sala para las demás. */
const citas: number[] = [];
test.afterEach(async ({ request }) => {
  const s = await sesion(request);
  for (const id of citas.splice(0)) await s.enviar('agenda/eliminar', { id, motivo: 'Fin de la prueba' });
});
/** Una cita de hoy del médico 9002 que ya espera; sin `registrado`, de alguien que todavía no es paciente. */
async function cita(s: Sesion, registrado = true) {
  const nombre = 'Emitir', apellido = `Ficticio ${letras()}`;
  const pac = registrado ? await s.enviar('pacientes', { nombre, apellido, sexo: 'F', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` }) : null;
  const c = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), ...(pac && { paciente_id: pac.id }), nombre, apellido, telefono: '809-555-0101', fecha: hoy(), hora: '07:30', medico_id: 9002,
    estudios: [{ estudio: 'Consulta general', costo: 0, medico_id: 9002 }], forzar: true });
  citas.push(Number(c.id));
  await s.enviar('agenda/flujo', { id: c.id, paso: 'llegada' });
  return { id: Number(c.id), nombre: `${nombre} ${apellido}` };
}
async function abrir(page: Page, ruta: string) {
  await entrar(page, 'e2e-medico');
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto(ruta);
}
/** Elige la hora (de la mañana) en el campo del kit: hora, minutos y «a. m.». */
async function elegirHora(page: Page, campo: RegExp, h: number, min: string) {
  await page.getByRole('dialog').getByRole('button', { name: campo }).or(page.getByRole('dialog').getByLabel(campo)).first().click();
  const columna = (titulo: string) => page.getByText(titulo, { exact: true }).last().locator('..');
  await columna('Hora').getByRole('button', { name: String(h), exact: true }).click();
  await columna('Min').getByRole('button', { name: min, exact: true }).click();
  await page.getByRole('button', { name: 'a. m.', exact: true }).click();
  await page.keyboard.press('Escape');
}
const consulta = async (s: Sesion) => Number((await s.enviar('consultorio/atender', { cita_id: (await cita(s)).id })).id);

test('una orden vacía avisa que no hay nada que emitir, sin preguntar antes por el diagnóstico', async ({ page, request }) => {
  const s = await sesion(request), id = await consulta(s);
  await abrir(page, `/consultorio/${id}`);
  await page.getByRole('button', { name: 'Análisis y estudios' }).click({ timeout: 20_000 });
  const v = page.getByRole('dialog'), pregunta = page.getByRole('alertdialog');
  await expect(v.getByLabel(/^Diagnóstico/)).toHaveValue('', { timeout: 20_000 });
  await v.getByRole('button', { name: 'Emitir', exact: true }).click();
  await expect(page.getByText(/No hay nada que emitir/).first()).toBeVisible();
  await expect(pregunta).toHaveCount(0);

  // Con algo escrito sí pregunta, y «Escribirlo» vuelve sin emitir ni perder el texto
  const texto = v.getByLabel('Texto del documento');
  await texto.fill('- Hemograma ficticio');
  await v.getByRole('button', { name: 'Emitir', exact: true }).click();
  await expect(pregunta).toContainText('Sin diagnóstico');
  await pregunta.getByRole('button', { name: 'Escribirlo' }).click();
  await expect(texto).toHaveValue('- Hemograma ficticio');
  expect((await s.leer(`consultorio/documentos?consulta=${id}`)).items).toEqual([]);

  await v.getByRole('button', { name: 'Emitir', exact: true }).click();
  await pregunta.getByRole('button', { name: 'Sí, emitir' }).click();
  await expect(v).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByRole('list', { name: 'Documentos emitidos' }).getByRole('listitem')).toHaveCount(1);
});

test('la constancia queda guardada con su llegada y su salida', async ({ page, request }) => {
  const s = await sesion(request), id = await consulta(s);
  await abrir(page, `/consultorio/${id}`);
  await page.getByRole('button', { name: 'Constancia de asistencia' }).click({ timeout: 20_000 });
  const v = page.getByRole('dialog').filter({ hasText: 'Llegó' });
  await expect(v.getByLabel(/Texto del documento/)).toHaveValue(/desde las? \d+:\d\d/, { timeout: 20_000 });
  await elegirHora(page, /^Llegó/, 8, '10');
  await elegirHora(page, /^Salió/, 9, '25');
  await expect(v.getByLabel(/Texto del documento/)).toHaveValue(/8:10.*9:25/s);
  await v.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(v).toHaveCount(0, { timeout: 20_000 });
  const [doc] = (await s.leer(`consultorio/documentos?consulta=${id}`)).items;
  expect(doc).toMatchObject({ tipo: 'asistencia', estado: 'activo' });
  expect(await s.leer(`certificados/detalle?id=${doc.id}`)).toMatchObject({ hora_llegada: '08:10', hora_salida: '09:25', consulta_id: id, fecha_vencimiento: null });
});

test('sin la Agenda, atender a quien no está registrado manda a Recepción y no ofrece abrir la cita', async ({ page, request }) => {
  const s = await sesion(request), c = await cita(s, false);
  await abrir(page, '/consultorio');
  await page.getByRole('row', { name: new RegExp(c.nombre) }).getByRole('button', { name: 'Atender' }).click({ timeout: 20_000 });
  await expect(page.getByText(/Pídele a Recepción que lo registre/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir la cita' })).toHaveCount(0);
  await expect(page).toHaveURL(/\/consultorio$/);
});

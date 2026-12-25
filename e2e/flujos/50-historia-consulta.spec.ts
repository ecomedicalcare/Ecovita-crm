/**
 * Flujo 50 · Historia clínica (docs/modulos/historia_clinica.md): desde la lista se abre un expediente, se escribe una
 * consulta (motivo y diagnóstico), se guarda en borrador, se cierra y queda en la pestaña Consultas. Por la API, las
 * reglas de la ficha: el borrador solo lo toca su autor, las notas privadas solo las ve él y una cerrada no se edita.
 * Pacientes y textos FICTICIOS, creados aquí con un apellido único (no dependen del orden ni de otros flujos).
 */
import { expect, test, type APIRequestContext } from '@playwright/test';
import { entrar, hoy, sesion, type Sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
/** Paciente ficticio nuevo con su expediente. */
async function expediente(s: Sesion) {
  const apellido = `Historia Ficticia ${letras()}`;
  const p = await s.enviar('pacientes', { nombre: 'Prueba', apellido, sexo: 'F', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` });
  const hc = await s.enviar('historia/crear_hc', { paciente_id: Number(p.id) });
  return { pid: Number(p.id), hc: Number(hc.id), numero: String(hc.numero), apellido };
}
const consulta = (hc_id: number, mas: Record<string, unknown> = {}) => ({
  hc_id, id: '', cerrar: 0, fecha_consulta: `${hoy()}T00:01`, medico_id: 9001, cita_id: '', tipo_consulta: 'primera', motivo_consulta: 'Dolor de cabeza ficticio',
  diagnostico_cie10: 'R51', diagnostico_nombre: 'Cefalea', tipo_diagnostico: 'presuntivo', signos: {}, examen_sistemas: {}, diagnosticos_otros: [], tratamientos: [], ...mas,
});
const post = async (request: APIRequestContext, s: Sesion, ruta: string, data: unknown) => (await request.post(`/api/${ruta}`, { headers: s.headers, data })).status();

test('el médico abre el expediente, escribe la consulta, la guarda en borrador y la cierra', async ({ page, request }) => {
  const s = await sesion(request);
  const e = await expediente(s);
  const motivo = `Dolor lumbar ficticio ${letras()}`;
  const dx = `Lumbalgia ficticia ${letras()}`;

  await entrar(page);
  await page.goto('/historia-clinica');
  // Buscar el expediente en la lista y abrirlo
  await page.getByRole('searchbox', { name: 'Buscar expedientes' }).or(page.getByLabel('Buscar expedientes')).first().fill(e.apellido);
  const fila = page.getByRole('row').filter({ hasText: e.apellido });
  await fila.getByRole('button', { name: 'Abrir expediente' }).click({ timeout: 20_000 });
  await expect(page).toHaveURL(new RegExp(`/historia-clinica/${e.hc}`));
  await expect(page.getByText(e.numero).first()).toBeVisible();

  // Nueva consulta: paso 1 el motivo
  await page.getByRole('button', { name: 'Nueva consulta' }).first().click();
  const modal = page.getByRole('dialog').filter({ hasText: 'Nueva consulta' });
  await expect(modal).toBeVisible();
  await modal.getByLabel(/Motivo de consulta/).fill(motivo);

  // Paso 2 el diagnóstico (escrito a mano)
  await modal.getByRole('button', { name: 'Siguiente' }).click();
  await modal.getByLabel('Código CIE-10').fill('M54.5');
  await modal.getByLabel('Descripción', { exact: true }).fill(dx);

  // Guardar en borrador: queda guardado y se puede seguir
  await modal.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByText('Borrador guardado. Puedes cerrarlo cuando termines.')).toBeVisible();
  const abierta = page.getByRole('dialog').filter({ hasText: 'Continuar consulta' });
  await expect(abierta.getByRole('status')).toContainText('Borrador guardado');
  await expect(abierta.getByRole('button', { name: 'Descartar borrador' })).toBeVisible();
  const borrador = await s.leer(`historia/expediente?id=${e.hc}`);
  expect(borrador.consultas).toHaveLength(1);
  expect(borrador.consultas[0]).toMatchObject({ estado: 'borrador', motivo_consulta: motivo, diagnostico_nombre: dx, diagnostico_cie10: 'M54.5', es_mia: true, puede_editar: true });

  // Cerrar: pide confirmación y la firma
  await abierta.getByRole('button', { name: 'Cerrar consulta' }).click();
  const confirma = page.getByRole('alertdialog').filter({ hasText: '¿Cerrar la consulta?' });
  await confirma.getByRole('button', { name: 'Cerrar consulta' }).click();
  await expect(page.getByRole('dialog').filter({ hasText: 'Continuar consulta' })).toBeHidden();

  // Pestaña Consultas: aparece cerrada, con su diagnóstico y su código
  await page.getByRole('tab', { name: /^Consultas/ }).click();
  const panel = page.getByRole('tabpanel');
  await expect(panel.getByText(dx).first()).toBeVisible();
  await expect(panel.getByText('M54.5').first()).toBeVisible();
  await expect(panel.getByText('Cerrada', { exact: true }).first()).toBeVisible();
  await expect(panel.getByText('Borrador', { exact: true })).toHaveCount(0);
  const cerrada = await s.leer(`historia/expediente?id=${e.hc}`);
  expect(cerrada.consultas).toHaveLength(1);
  expect(cerrada.consultas[0]).toMatchObject({ estado: 'cerrada', motivo_consulta: motivo, diagnostico_nombre: dx, puede_editar: false });
  expect(cerrada.consultas[0].cerrada_en).toBeTruthy();
});

test('API: el borrador es de su autor, las notas privadas no se comparten y una cerrada no se edita', async ({ request }) => {
  const s = await sesion(request), otro = await sesion(request, 'e2e-medico');
  const e = await expediente(s);
  const priv = `Nota privada ficticia ${letras()}`;

  // Borrador del médico 9001 con nota privada
  const b = await s.enviar('historia/consulta_guardar', consulta(e.hc, { notas_privadas: priv }));
  const id = Number(b.id);
  expect(b.version).toBeTruthy();

  // Otro médico (9002, con permisos de historia) no lo edita, no lo descarta y no ve la nota privada
  expect(await post(request, otro, 'historia/consulta_guardar', consulta(e.hc, { id, motivo_consulta: 'Cambio ajeno', medico_id: 9002 }))).toBe(403);
  expect(await post(request, otro, 'historia/consulta_eliminar', { id })).toBe(403);
  const vistaOtro = (await otro.leer(`historia/consulta?id=${id}`)).consulta;
  expect(vistaOtro).toMatchObject({ notas_privadas: null, ve_privadas: false, es_mia: false, puede_editar: false, tiene_privadas: true });
  expect((await s.leer(`historia/consulta?id=${id}`)).consulta).toMatchObject({ notas_privadas: priv, ve_privadas: true, es_mia: true, puede_editar: true });

  // Una versión vieja no pisa lo guardado después (otra pestaña)
  const v1 = String(b.version);
  await s.enviar('historia/consulta_guardar', consulta(e.hc, { id, motivo_consulta: 'Segunda versión', version: v1 }));
  expect(await post(request, s, 'historia/consulta_guardar', consulta(e.hc, { id, motivo_consulta: 'Versión vieja', version: v1 }))).toBe(409);

  // Cerrar sin diagnóstico no se puede; con diagnóstico sí
  expect(await post(request, s, 'historia/consulta_guardar', consulta(e.hc, { id, cerrar: 1, diagnostico_nombre: '', diagnostico_cie10: '' }))).toBe(422);
  await s.enviar('historia/consulta_guardar', consulta(e.hc, { id, cerrar: 1 }));

  // Cerrada: ni su autor la edita ni se descarta; solo el superadmin la reabre, y con motivo
  expect(await post(request, s, 'historia/consulta_guardar', consulta(e.hc, { id, motivo_consulta: 'Corrección' }))).toBe(403);
  expect(await post(request, s, 'historia/consulta_eliminar', { id })).toBe(403);
  expect(await post(request, otro, 'historia/consulta_reabrir', { id, motivo: 'Corrección ficticia' })).toBe(403);
  expect(await post(request, s, 'historia/consulta_reabrir', { id, motivo: '' })).toBe(400);

  // Crear el expediente dos veces no repite: devuelve el mismo
  const otra = await s.enviar('historia/crear_hc', { paciente_id: e.pid });
  expect(otra).toMatchObject({ id: e.hc, numero: e.numero, existia: true });
});

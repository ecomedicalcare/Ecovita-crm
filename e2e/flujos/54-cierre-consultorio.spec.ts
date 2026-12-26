/**
 * Flujo 54 · cierre del Consultorio (25-dic-2026): lo que falló al probar todos sus botones, para que no vuelva, y las
 * reglas del certificado también en la API. Datos FICTICIOS.
 */
import { expect, test, type Page } from '@playwright/test';
import { entrar, hoy, sesion, type Sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
/** Una cita de hoy que ya espera en la sala; sin `registrado`, de alguien que todavía no es paciente. */
async function cita(s: Sesion, medico: number, registrado = true) {
  const nombre = 'Cierre', apellido = `Ficticio ${letras()}`, telefono = '809-555-0101';
  const pac = registrado ? await s.enviar('pacientes', { nombre, apellido, sexo: 'F', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` }) : null;
  const c = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), ...(pac && { paciente_id: pac.id }), nombre, apellido, telefono, fecha: hoy(), hora: '10:00', medico_id: medico,
    estudios: [{ estudio: 'Consulta general', costo: 0, medico_id: medico }], forzar: true });
  await s.enviar('agenda/flujo', { id: c.id, paso: 'llegada' });
  return { id: Number(c.id), pid: Number(pac?.id ?? 0), nombre: `${nombre} ${apellido}` };
}
async function abrir(page: Page, ruta: string) {
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto(ruta);
}

test('la consulta no se cae ni agrega lo que nadie eligió', async ({ page, request }) => {
  const s = await sesion(request);
  const { id: c } = await cita(s, 9002);
  const { id } = await s.enviar('consultorio/atender', { cita_id: c });
  await entrar(page, 'e2e-medico');
  await abrir(page, `/consultorio/${id}`);

  // BTN-1: la fecha de la consulta es obligatoria, así que no se puede borrar
  const motivo = page.getByLabel(/Motivo de consulta/);
  await motivo.fill('Texto que no se puede perder', { timeout: 20_000 });
  await page.getByLabel(/^Fecha/).first().click();
  await expect(page.getByRole('button', { name: 'Hoy', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Borrar', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  // Mientras el calendario se cierra ya se puede escribir en otro campo: el foco no regresa solo a la fecha
  await motivo.focus();
  await page.waitForTimeout(500);
  await expect(motivo).toBeFocused();
  await expect(motivo).toHaveValue('Texto que no se puede perder');

  // BTN-2: con la caja ya vacía, un segundo Enter no agrega una sugerencia
  const otros = page.getByRole('combobox', { name: /diagn[oó]stico/i }).last();
  await otros.fill('diabetes');
  await otros.press('Enter');
  await expect(otros).toHaveValue('');
  await page.waitForTimeout(1200);
  await otros.press('Enter');
  await expect(page.getByText('diabetes', { exact: true })).toBeVisible();
  await expect(page.getByText(/Diabetes mellitus/)).toHaveCount(0);

  // BTN-6: no poder descartar no quiere decir que no se guardó
  await page.keyboard.press('Control+s');
  await expect(page.getByText(/Borrador guardado/).first()).toBeVisible();
  await page.route('**/api/consultorio/descartar', (r) => r.fulfill({ status: 409, json: { error: 'Esta consulta ya tiene documentos.', codigo: 'documentos' } }));
  const descartar = page.getByRole('button', { name: 'Descartar' });
  if (!(await descartar.count())) await page.getByRole('button', { name: /Más/ }).last().click();
  await page.getByRole('button', { name: 'Descartar' }).or(page.getByRole('menuitem', { name: /Descartar/ })).first().click();
  await page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: 'Descartar' }).click();
  await expect(page.getByText(/ya tiene documentos/).first()).toBeVisible();
  await expect(page.getByText(/No se guardó/)).toHaveCount(0);

  // BTN-5: la alergia a medio escribir pregunta antes de cerrarse
  await page.getByRole('button', { name: 'Agregar alergia' }).first().click();
  await page.getByLabel(/Alérgeno/).fill('Ficticina');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText('¿Descartar los cambios?')).toBeVisible();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page.getByLabel(/Alérgeno/)).toHaveValue('Ficticina');
});

test('«Atender siguiente» salta a quien no está registrado y el control lleva a su médico', async ({ page, request }) => {
  const s = await sesion(request);
  // BTN-3
  const sin = await cita(s, 9002, false), con = await cita(s, 9002);
  const b = await s.leer('consultorio/bandeja?medico=9002');
  const sala = b.filas.atender.filter((f: { estado: string }) => f.estado === 'sala');
  expect(sala.map((f: { cita_id: number }) => f.cita_id)).toEqual(expect.arrayContaining([sin.id, con.id]));
  expect(b.siguiente.cita_id).toBe(sala.find((f: { paciente_id: number | null }) => f.paciente_id).cita_id);

  // BTN-4
  await entrar(page, 'e2e');
  await abrir(page, `/agenda?paciente_id=${con.pid}&fecha=${hoy()}&medico=9002`);
  const v = page.getByRole('dialog');
  await expect(v).toBeVisible({ timeout: 20_000 });
  await expect(v.getByLabel(/^Médico/).first()).not.toContainText('Sin asignar');
});

test('la API no guarda un certificado que la ventana no dejaría emitir', async ({ request }) => {
  const s = await sesion(request);
  const { pid } = await cita(s, 9001);
  const crear = async (x: object) => {
    const r = await request.post('/api/certificados/crear', { headers: s.headers, data: { paciente_id: pid, tipo_certificado: 'buena_salud', medico_ref_id: 9001, texto_personalizado: 'Texto ficticio.', apto: 1, ...x } });
    return { estado: r.status(), txt: await r.text() };
  };
  const casos: [object, RegExp][] = [
    [{ medico_ref_id: '' }, /Elige el médico emisor/],
    [{ texto_personalizado: 'Reposo desde [FECHA_INICIO].' }, /Falta completar en el texto/],
    [{ tipo_certificado: 'viaje', apto: 0, texto_personalizado: 'Está apto para viajar.' }, /No apto/],
    [{ reposo_dias: 400 }, /de 1 a 365/],
    [{ sv_ta_sistolica: 500 }, /fuera de lo posible/],
  ];
  for (const [x, dice] of casos) {
    const r = await crear(x);
    expect(r.estado, JSON.stringify(x)).toBe(400);
    expect(r.txt).toMatch(dice);
  }
  expect((await crear({ reposo_dias: 3, sv_ta_sistolica: 120, sv_ta_diastolica: 80 })).estado).toBe(200);
});

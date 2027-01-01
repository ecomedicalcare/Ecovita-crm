/**
 * Flujo 48 · con-2 y con-3 (docs/plan-consultorio.md): el médico atiende desde su bandeja, escribe la consulta en una sola
 * página y la finaliza; la cita se completa sola y otro médico no ve nada de eso. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion, type Sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
/** Una cita de hoy, sin costo, de un paciente nuevo que ya espera en la sala. */
async function cita(s: Sesion, medico: number, hora: string) {
  const sufijo = letras(), nombre = 'Consulta', apellido = `Ficticia ${sufijo}`;
  const pac = await s.enviar('pacientes', { nombre, apellido, sexo: 'F', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` });
  const c = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), paciente_id: pac.id, nombre, apellido, telefono: '809-555-0101', fecha: hoy(), hora, medico_id: medico,
    estudios: [{ estudio: 'Consulta general', costo: 0, medico_id: medico }], forzar: true });
  await s.enviar('agenda/flujo', { id: c.id, paso: 'llegada' });
  return { id: Number(c.id), nombre: `${nombre} ${apellido}` };
}

test('cada médico ve y toca solo lo suyo', async ({ request }) => {
  const admin = await sesion(request), otro = await sesion(request, 'e2e-medico');
  const mia = await cita(admin, 9001, '08:00'), suya = await cita(admin, 9002, '08:30');

  const b = await otro.leer('consultorio/bandeja');
  expect(b.medico_id).toBe(9002);
  expect(b.medicos).toEqual([]);
  const ids = b.filas.atender.map((f: { cita_id: number }) => f.cita_id);
  expect(ids).toContain(suya.id);
  expect(ids).not.toContain(mia.id);
  // Pedir la bandeja de otro médico (o la de todos) por la URL
  for (const m of ['9001', 'todos']) expect((await request.get(`/api/consultorio/bandeja?medico=${m}`, { headers: otro.headers })).status(), m).toBe(403);

  // Ni atender su cita, ni leer, guardar, finalizar o descartar su consulta
  expect((await request.post('/api/consultorio/atender', { headers: otro.headers, data: { cita_id: mia.id } })).status()).toBe(403);
  const { id } = await admin.enviar('consultorio/atender', { cita_id: mia.id });
  // N2-11: la consulta de otro médico responde como si no existiera
  expect((await request.get(`/api/consultorio/consulta?id=${id}`, { headers: otro.headers })).status()).toBe(404);
  for (const a of ['guardar', 'finalizar', 'descartar']) {
    expect((await request.post(`/api/consultorio/${a}`, { headers: otro.headers, data: { id, motivo_consulta: 'ajeno', diagnostico_nombre: 'ajeno' } })).status(), a).toBe(404);
  }
  // Dos clics en «Atender» abren la misma consulta
  expect(await admin.enviar('consultorio/atender', { cita_id: mia.id })).toMatchObject({ id, nueva: false });
  // Descartar devuelve al paciente a «Por atender»
  await admin.enviar('consultorio/descartar', { id });
  expect((await admin.leer('consultorio/bandeja')).filas.atender.find((f: { cita_id: number }) => f.cita_id === mia.id)?.estado).toBe('sala');
});

test('nada de lo escrito se pisa ni se pierde en silencio', async ({ request }) => {
  const s = await sesion(request);
  const c = await cita(s, 9001, '10:00');
  const { id } = await s.enviar('consultorio/atender', { cita_id: c.id });
  const { version } = await s.leer(`consultorio/consulta?id=${id}`);
  const guardar = (data: object) => request.post('/api/consultorio/guardar', { headers: s.headers, data: { id, cita_id: c.id, medico_id: 9001, ...data } });
  // Dos pestañas con la misma versión: la segunda no borra lo que guardó la primera
  const uno = await guardar({ version, motivo_consulta: 'Lo que escribió la primera' });
  const nueva = (await uno.json()).version;
  const dos = await guardar({ version, motivo_consulta: 'Vieja' });
  expect(dos.status()).toBe(409);
  expect((await s.leer(`consultorio/consulta?id=${id}`)).detalle.consulta.motivo_consulta).toBe('Lo que escribió la primera');
  // Un borrador retomado con el control ya vencido se sigue guardando
  expect((await guardar({ version: nueva, motivo_consulta: 'Sigue', proximo_control: '2026-01-05' })).status()).toBe(200);
  // Autoguardado y «Finalizar» a la vez: la consulta queda firmada, nunca vuelve a borrador
  const fin = { id, cita_id: c.id, medico_id: 9001, tipo_consulta: 'primera', motivo_consulta: 'Final', diagnostico_nombre: 'Cefalea', tratamientos: [{ medicamento: 'Ficticina' }] };
  const rs = await Promise.all([request.post('/api/consultorio/finalizar', { headers: s.headers, data: fin }), request.post('/api/consultorio/finalizar', { headers: s.headers, data: fin }), guardar({ motivo_consulta: 'Tarde' })]);
  expect(rs.slice(0, 2).filter((r) => r.status() === 200)).toHaveLength(1);
  const d = (await s.leer(`consultorio/consulta?id=${id}`)).detalle;
  expect(d.consulta).toMatchObject({ estado: 'cerrada', motivo_consulta: 'Final' });
  expect(d.tratamientos).toHaveLength(1);
});

test('atender, escribir, finalizar y pasar al siguiente', async ({ page, request }) => {
  const s = await sesion(request);
  const uno = await cita(s, 9002, '09:00'), dos = await cita(s, 9002, '09:30');
  await entrar(page, 'e2e-medico');
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto('/consultorio');
  await page.getByRole('row', { name: new RegExp(uno.nombre) }).getByRole('button', { name: 'Atender' }).click();
  await expect(page).toHaveURL(/\/consultorio\/\d+$/, { timeout: 20_000 });
  await expect(page.getByRole('heading', { level: 1 })).toContainText(uno.nombre, { timeout: 20_000 });

  // Sin motivo ni diagnóstico no se finaliza
  await page.getByRole('button', { name: 'Finalizar consulta' }).click();
  await expect(page.getByText(/Para finalizar falta/)).toBeVisible();
  await page.getByLabel(/Motivo de consulta/).fill('Dolor de cabeza de tres días');
  await page.getByLabel(/Diagnóstico principal/).fill('Cefalea tensional');
  // Una temperatura imposible se marca y no deja finalizar
  await page.getByLabel('Temperatura').fill('380');
  await expect(page.getByText('Revisa: de 30 a 45 °C.')).toBeVisible();
  await page.getByRole('button', { name: 'Finalizar consulta' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.getByLabel('Temperatura').fill('38');
  // Ctrl+S guarda el borrador y al volver a abrir sigue ahí
  await page.keyboard.press('Control+s');
  await expect(page.getByText(/Borrador guardado/).first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/Motivo de consulta/)).toHaveValue('Dolor de cabeza de tres días', { timeout: 20_000 });

  await page.getByRole('button', { name: 'Finalizar consulta' }).click();
  await page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: 'Finalizar consulta' }).click();
  // Quien espera en la sala es el siguiente
  await page.getByRole('button', { name: 'Volver al consultorio' }).click({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/consultorio$/);

  const b = await s.leer('consultorio/bandeja?medico=9002');
  const hecha = b.filas.finalizadas.find((f: { cita_id: number }) => f.cita_id === uno.id);
  expect(hecha).toBeTruthy();
  // Finalizada: solo lectura, y la API tampoco la deja cambiar
  await page.goto(`/consultorio/${hecha.consulta_id}`);
  await expect(page.getByText('Consulta finalizada').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel(/Motivo de consulta/)).toHaveCount(0);
  expect((await request.post('/api/consultorio/guardar', { headers: s.headers, data: { id: hecha.consulta_id, motivo_consulta: 'otro' } })).status()).toBeGreaterThanOrEqual(400);

  // La cita quedó completada en la Agenda, y «Atender» solo lleva a la misma consulta
  expect(JSON.stringify(await s.leer(`agenda/cita?id=${uno.id}`))).toContain('"estado":"completada"');
  expect(await s.enviar('consultorio/atender', { cita_id: uno.id })).toMatchObject({ id: hecha.consulta_id, nueva: false });
  // El siguiente sale de la sala por orden de llegada, y al finalizarlo no queda como pendiente
  const c2 = await s.enviar('consultorio/atender', { cita_id: dos.id });
  const f2 = await s.enviar('consultorio/finalizar', { id: c2.id, medico_id: 9002, tipo_consulta: 'primera', motivo_consulta: 'Control', diagnostico_nombre: 'Cefalea', fecha_consulta: `${hoy()}T00:01` });
  expect(f2.cita_aviso).toBeNull();
  expect(f2.siguiente?.cita_id).not.toBe(dos.id);
});

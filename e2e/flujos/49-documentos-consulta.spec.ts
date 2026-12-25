/**
 * Flujo 49 · con-4 (docs/plan-consultorio.md): receta, licencia médica y constancia de asistencia desde la consulta, con su
 * paciente y su médico; otro médico no puede, y lo que ya se emitió no queda sin consulta. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion, type Sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
/** Una consulta en borrador de un paciente nuevo que llegó hoy. */
async function consulta(s: Sesion, medico: number, hora: string, paciente?: { id: number; nombre: string; apellido: string }) {
  const p = paciente ?? { id: 0, nombre: 'Documento', apellido: `Ficticio ${letras()}` };
  if (!p.id) p.id = Number((await s.enviar('pacientes', { nombre: p.nombre, apellido: p.apellido, sexo: 'F', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` })).id);
  const c = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), paciente_id: p.id, nombre: p.nombre, apellido: p.apellido, telefono: '809-555-0101', fecha: hoy(), hora, medico_id: medico,
    estudios: [{ estudio: 'Consulta general', costo: 0, medico_id: medico }], forzar: true });
  await s.enviar('agenda/flujo', { id: c.id, paso: 'llegada' });
  return { id: Number((await s.enviar('consultorio/atender', { cita_id: c.id })).id), p };
}
const licencia = (consulta_id: number, paciente_id: number, mas = {}) => ({ consulta_id, paciente_id, tipo_certificado: 'licencia', idioma_certificado: 'es', fecha_inicio: '2026-12-30', reposo_dias: 3, texto_personalizado: 'Reposo ficticio.', ...mas });
const constancia = (consulta_id: number, paciente_id: number, mas = {}) => ({ consulta_id, paciente_id, tipo_certificado: 'asistencia', idioma_certificado: 'es', fecha_inicio: hoy(), hora_llegada: '09:00', hora_salida: '09:40', texto_personalizado: 'Asistió.', ...mas });

test('los documentos son de su consulta: ni otro médico, ni otro paciente, ni sueltos', async ({ request }) => {
  const admin = await sesion(request), otro = await sesion(request, 'e2e-medico');
  const mia = await consulta(admin, 9001, '11:00'), ajeno = await consulta(admin, 9002, '11:30');
  const crear = async (s: Sesion, data: object) => (await request.post('/api/certificados/crear', { headers: s.headers, data })).status();
  expect(await crear(otro, licencia(mia.id, mia.p.id))).toBe(403);
  expect(await crear(admin, licencia(mia.id, ajeno.p.id))).toBe(409);
  expect(await crear(admin, { ...licencia(0, mia.p.id), consulta_id: null })).toBe(409);
  expect(await crear(admin, licencia(mia.id, mia.p.id, { reposo_dias: 0 }))).toBeGreaterThanOrEqual(400);
  expect(await crear(admin, constancia(mia.id, mia.p.id, { hora_salida: '08:00' }))).toBeGreaterThanOrEqual(400);
  expect((await request.get(`/api/consultorio/documentos?consulta=${mia.id}`, { headers: otro.headers })).status()).toBe(403);

  // Se emiten de una vez, firma el médico de la consulta aunque se pida otro, y no vencen
  const lic = await admin.enviar('certificados/crear', licencia(mia.id, mia.p.id, { medico_ref_id: 9002, dirigido_a: 'Empresa Ficticia' }));
  await admin.enviar('certificados/crear', constancia(mia.id, mia.p.id));
  const d = await admin.leer(`certificados/detalle?id=${lic.cert_id}`);
  expect(d).toMatchObject({ estado: 'activo', consulta_id: mia.id, dirigido_a: 'Empresa Ficticia', reposo_dias: 3, fecha_vencimiento: null, renovable: false, evaluacion_id: null });
  expect(d.fecha_fin).toContain('2027-01-01');
  expect(d.medico.id).toBe(9001);
  await admin.enviar('certificados/editar', { cert_id: lic.cert_id, ...licencia(mia.id, mia.p.id, { reposo_dias: 5 }) });
  expect((await admin.leer(`certificados/detalle?id=${lic.cert_id}`)).fecha_fin).toContain('2027-01-03');

  // Traducir también es corregir: ni otro médico ni con datos sin llenar
  const traducir = async (s: Sesion, texto_personalizado: string) => (await request.post('/api/certificados/idioma', { headers: s.headers, data: { cert_id: lic.cert_id, idioma_certificado: 'en', texto_personalizado } })).status();
  expect(await traducir(otro, 'Rest for 30 days.')).toBe(403);
  expect(await traducir(admin, 'Rest for [REPOSO_DIAS] days.')).toBeGreaterThanOrEqual(400);

  const docs = await admin.leer(`consultorio/documentos?consulta=${mia.id}`);
  expect(docs.items.map((x: { titulo: string }) => x.titulo).sort()).toEqual(['Constancia de asistencia', 'Licencia médica']);
  expect(docs.llegada).toMatch(/^\d\d:\d\d$/);
  // Con documentos emitidos, la consulta no se descarta
  expect((await request.post('/api/consultorio/descartar', { headers: admin.headers, data: { id: mia.id } })).status()).toBe(409);
});

test('recetar de nuevo lo que ya toma reemplaza al anterior', async ({ request }) => {
  const s = await sesion(request);
  const uno = await consulta(s, 9001, '12:00');
  const fin = (id: number, dosis: string) => s.enviar('consultorio/finalizar', { id, medico_id: 9001, tipo_consulta: 'primera', motivo_consulta: 'Control', diagnostico_nombre: 'Hipertensión', fecha_consulta: `${hoy()}T00:01`, tratamientos: [{ medicamento: 'Ficticina', dosis }] });
  await fin(uno.id, '5 mg');
  const dos = await consulta(s, 9001, '12:30', uno.p);
  await fin(dos.id, '10 mg');
  const meds = async () => ((await s.leer(`consultorio/consulta?id=${dos.id}`)).expediente.tratamientos as { activo: boolean; dosis: string; motivo_fin: string | null }[]);
  const activos = async () => (await meds()).filter((t) => t.activo).map((t) => t.dosis);
  expect(await activos()).toEqual(['10 mg']);
  expect((await meds()).find((t) => !t.activo)).toMatchObject({ dosis: '5 mg', motivo_fin: 'Cambio de medicamento' });

  // Reabrir una consulta vieja no revive una dosis superada, y cerrarla otra vez no quita la última
  const tres = await consulta(s, 9001, '13:00', uno.p);
  await fin(tres.id, '20 mg');
  const reabrir = (id: number) => s.enviar('historia/consulta_reabrir', { id, motivo: 'Corrección ficticia' });
  await reabrir(dos.id);
  expect(await activos()).toEqual(['20 mg']);
  await fin(dos.id, '12 mg');
  expect(await activos()).toEqual(['20 mg']);
  expect((await meds()).map((t) => t.dosis).sort()).toEqual(['12 mg', '20 mg', '5 mg']);
  // Reabrir la última devuelve solo la que ella cambió
  await reabrir(tres.id);
  expect(await activos()).toEqual(['12 mg']);
});

test('el médico emite sin salir de la consulta', async ({ page, request, context }) => {
  const admin = await sesion(request);
  const { id, p } = await consulta(admin, 9002, '14:00');
  await entrar(page, 'e2e-medico');
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto(`/consultorio/${id}`);
  await page.getByLabel(/Motivo de consulta/).fill('Dolor de cabeza', { timeout: 20_000 });
  await page.getByLabel(/Diagnóstico principal/).fill('Cefalea tensional');

  // Licencia: sale con el diagnóstico que se está escribiendo y la fecha final contada
  await page.getByRole('button', { name: 'Licencia médica' }).click();
  const v = page.getByRole('dialog');
  await expect(v.getByLabel('Diagnóstico (opcional)')).toHaveValue('Cefalea tensional', { timeout: 20_000 });
  await expect(v).toContainText(p.apellido);
  await v.getByLabel(/Días de reposo/).fill('2');
  await expect(v.getByLabel(/Texto del documento/)).toHaveValue(/reposo de 2 días.*por diagnóstico de Cefalea tensional\./);
  await v.getByLabel('Dirigido a (opcional)').fill('Empresa Ficticia');
  const [hoja] = await Promise.all([context.waitForEvent('page'), v.getByRole('button', { name: 'Guardar e imprimir' }).click()]);
  await expect(hoja.getByRole('heading', { name: 'LICENCIA MÉDICA' })).toBeVisible({ timeout: 20_000 });
  await expect(hoja.getByText('Dirigido a: Empresa Ficticia')).toBeVisible();
  await expect(hoja.getByText(/reposo de 2 días/)).toBeVisible();
  await hoja.close();
  await expect(v).toHaveCount(0);
  const lista = page.getByRole('list', { name: 'Documentos emitidos' });
  await expect(lista).toContainText('Licencia médica');

  // Constancia: la hora de llegada viene de la Agenda y no lleva el diagnóstico
  await page.getByRole('button', { name: 'Constancia de asistencia' }).click();
  await expect(v.getByLabel(/Texto del documento/)).toHaveValue(/desde las? \d+:\d\d/, { timeout: 20_000 });
  expect(await v.getByLabel(/Texto del documento/).inputValue()).not.toContain('Cefalea');
  await v.getByRole('button', { name: 'Cancelar' }).click();
  await expect(v).toHaveCount(0);

  // Receta: paciente y médico fijos
  await page.getByRole('button', { name: 'Receta', exact: true }).click();
  await expect(v.getByLabel(/Médico que firma/)).toBeDisabled({ timeout: 20_000 });
  await expect(v.getByRole('button', { name: 'Cambiar paciente' })).toHaveCount(0);
  await expect(v.getByRole('button', { name: 'Emitir e imprimir' })).toBeVisible();
  await v.getByRole('button', { name: 'Cancelar' }).click();
  // Lo escrito en la consulta se guardó antes de emitir
  expect((await admin.leer(`consultorio/consulta?id=${id}`)).detalle.consulta.diagnostico_nombre).toBe('Cefalea tensional');
});

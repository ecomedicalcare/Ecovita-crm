/**
 * Flujo 54 · fcu-3 (docs/plan-flujo-clinico-unico.md, N2 y N3): la evaluación nueva llega con lo que la historia clínica
 * ya sabe, y el certificado de aptitud física toma la aptitud de la evaluación vinculada. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');

test('la evaluación nueva trae antecedentes, alergias y medicación de la historia; el certificado su aptitud', async ({ request }) => {
  const s = await sesion(request);
  const p = await s.enviar('pacientes', { nombre: 'Evaluada', apellido: `Ficticia ${letras()}`, sexo: 'F', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` });
  const pid = Number(p.id);
  const hc = await s.enviar('historia/crear_hc', { paciente_id: pid });
  await s.enviar('historia/guardar_antecedentes', { hc_id: hc.id, personales: { hipertension: 1, diabetes: 0 }, familiares: { cancer: 1 } });
  await s.enviar('historia/alergia_guardar', { hc_id: hc.id, id: '', tipo: 'medicamento', agente: 'Penicilina ficticia', reaccion: 'Urticaria', severidad: 'severa', confirmada: 1 });

  // N2: la evaluación nueva llega llena; lo que la historia no marcó no se da por negado
  const f = await s.leer(`evaluaciones/form?paciente_id=${pid}`);
  expect(f.desde_hc).toMatchObject({ hc_id: Number(hc.id), numero: String(hc.numero) });
  expect(f.valores).toMatchObject({ ant_hipertension: true, antfam_cancer: true });
  expect(String(f.valores.ant_negados ?? '')).not.toContain('ant_diabetes');
  expect(f.extra.alergias.lista).toEqual([expect.objectContaining({ agente: 'Penicilina ficticia', severidad: 'severa' })]);

  // N3: con la evaluación vinculada «No apto», el certificado sale «No apto» aunque se mande apto (y pide justificación)
  const base = { paciente_id: pid, medico_firma_id: 9001, vigencia_dias: 90, valores: { impresion_clinica: 'Prueba.' }, extra: {}, motivo: { cat: [], op: [], txt: {} },
    peso_unidad: 'kg', empresa_id: null, actividad_fisica: '', estado: 'borrador' };
  const ev = await s.enviar('evaluaciones/guardar', { ...base, motivo: { cat: ['laboral'], op: ['lab_preempleo'], txt: {} }, aptitud: 'no_apto' });
  const cert = { paciente_id: pid, tipo_certificado: 'aptitud_fisica', idioma_certificado: 'es', medico_ref_id: 9001, apto: '1', evaluacion_id: ev.id };
  expect((await request.post('/api/certificados/crear', { headers: s.headers, data: cert })).status()).toBe(409);
  const c = await s.enviar('certificados/crear', { ...cert, justificacion_no_apto: 'Prueba ficticia de la regla.' });
  expect((await s.leer(`certificados/detalle?id=${c.cert_id}`)).apto).toBe(false);
});

test('fcu-3b: la evaluación ocupacional se abre desde la consulta, una sola, con sus signos, y sale en sus documentos', async ({ request }) => {
  const s = await sesion(request);
  const p = await s.enviar('pacientes', { nombre: 'Ocupacional', apellido: `Ficticio ${letras()}`, sexo: 'M', telefono: `809556${String(1000 + Math.floor(Math.random() * 8999))}` });
  const pid = Number(p.id);
  const { id } = await s.enviar('consultorio/atender', { paciente_id: pid });
  const { version } = await s.leer(`consultorio/consulta?id=${id}`);
  await s.enviar('consultorio/guardar', { id, version, medico_id: 9001, tipo_consulta: 'ocupacional', motivo_consulta: 'Preempleo ficticio',
    signos: { presion_sistolica: 124, presion_diastolica: 78, frecuencia_cardiaca: 70, peso: 72.5, talla: 170 } });

  const ev = await s.enviar('consultorio/evaluacion', { consulta: id });
  expect(ev).toMatchObject({ ok: true, nueva: true });
  expect(await s.enviar('consultorio/evaluacion', { consulta: id })).toMatchObject({ id: ev.id, nueva: false });

  const f = await s.leer(`evaluaciones/form?id=${ev.id}`);
  expect(f.estado).toBe('solicitada');
  expect(f.valores).toMatchObject({ sv_presion_sistolica: 124, sv_presion_diastolica: 78, sv_fc: 70, sv_peso: 72.5, sv_talla: 170 });
  expect(f.desde_hc?.campos).toBeGreaterThanOrEqual(5);

  const d = await s.leer(`consultorio/documentos?consulta=${id}`);
  expect(d.puede.evaluaciones).toBe(true);
  expect(d.items).toEqual([expect.objectContaining({ clase: 'evaluacion', id: ev.id, estado: 'borrador' })]);
  expect((await s.leer(`consultorio/consulta?id=${id}`)).detalle.consulta.tipo_consulta).toBe('ocupacional');
});

test('fcu-3b: desde la consulta, «Evaluación ocupacional» abre su formulario ya lleno', async ({ page, request }) => {
  const s = await sesion(request);
  const p = await s.enviar('pacientes', { nombre: 'Pantalla', apellido: `Ficticia ${letras()}`, sexo: 'F', telefono: `809557${String(1000 + Math.floor(Math.random() * 8999))}` });
  const { id } = await s.enviar('consultorio/atender', { paciente_id: Number(p.id) });
  const { version } = await s.leer(`consultorio/consulta?id=${id}`);
  await s.enviar('consultorio/guardar', { id, version, medico_id: 9001, motivo_consulta: 'Preempleo ficticio', signos: { presion_sistolica: 118, presion_diastolica: 76 } });
  await entrar(page);
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto(`/consultorio/${id}`);
  await page.getByRole('button', { name: 'Evaluación ocupacional' }).click();
  await expect(page).toHaveURL(/\/evaluacion_medica\/\d+\/editar/, { timeout: 20_000 });
  await expect(page.getByText(/datos de la historia clínica/).first()).toBeVisible();
});

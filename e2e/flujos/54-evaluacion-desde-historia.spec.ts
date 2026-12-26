/**
 * Flujo 54 · fcu-3 (docs/plan-flujo-clinico-unico.md, N2 y N3): la evaluación nueva llega con lo que la historia clínica
 * ya sabe, y el certificado de aptitud física toma la aptitud de la evaluación vinculada. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { sesion } from './api';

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

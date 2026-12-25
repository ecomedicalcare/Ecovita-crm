/** Evaluación médica (25-dic-2026): lo que se guarda es lo que se escribió. Datos ficticios. */
import { expect, test } from '@playwright/test';
import { extraVacio, type ExtraEval } from '@ecovita/shared';
import { FIRMA_PACIENTE, sesion } from './api';

const base = { paciente_id: 1, medico_firma_id: 9001, vigencia_dias: 90, valores: { impresion_clinica: 'Base (prueba).' }, extra: {},
  motivo: { cat: [], op: [], txt: {} }, peso_unidad: 'kg', empresa_id: null, actividad_fisica: '', aptitud: '' };

test('evaluación: ni se recorta, ni se borra, ni reaparece lo que se quitó', async ({ request }) => {
  const s = await sesion(request);
  type Form = { valores: Record<string, unknown>; extra: ExtraEval };
  const leer = (id: number) => s.leer<Form>(`evaluaciones/form?id=${id}`);
  const con = (valores: object, extra: object = {}, mas: object = {}) => ({ ...base, estado: 'borrador', valores: { ...base.valores, ...valores }, extra: { ...extraVacio(), ...extra }, ...mas });

  // «<» y «>» son parte de lo que escribe el médico
  const alergia = { tipo: 'medicamento', agente: 'Penicilina', reaccion: 'Urticaria', severidad: 'moderada' };
  const { id } = await s.enviar<{ id: number }>('evaluaciones/guardar', con({ observaciones_medicas: 'PA <140/90 y Hb >12' }, { alergias: { ninguna: false, lista: [alergia] } }));
  let f = await leer(id);
  expect(f.valores).toMatchObject({ observaciones_medicas: 'PA <140/90 y Hb >12', ant_alergias_med: true });

  // Quitar la última alergia la quita también de la casilla que usa el PDF
  await s.enviar('evaluaciones/guardar', con(f.valores, {}, { id }));
  f = await leer(id);
  expect(f.valores).toMatchObject({ ant_alergias_med: false, ant_alergias_med_desc: '' });

  // Una saturación de 980 no se convierte en 100
  expect(JSON.stringify(await s.enviar('evaluaciones/guardar', con({ sv_spo2: 980 }, {}, { id }), 400))).toContain('Saturación de oxígeno: 980');
  expect((await leer(id)).valores.sv_spo2).toBeNull();
});

test('evaluación: no se firma sin la firma del paciente ni, si es laboral, sin aptitud; 150/95 no sale «Sano»', async ({ request }) => {
  const s = await sesion(request), firmada = { ...base, estado: 'finalizado' }, laboral = { cat: ['laboral'], op: [], txt: {} };
  const conFirma = { ...base.valores, firma_paciente_img: FIRMA_PACIENTE };
  expect(JSON.stringify(await s.enviar('evaluaciones/guardar', firmada, 400))).toContain('Falta la firma del paciente');
  expect(JSON.stringify(await s.enviar('evaluaciones/guardar', { ...firmada, valores: conFirma, motivo: laboral }, 400))).toContain('conclusión de aptitud');
  // Laboral con aptitud y firma, y una general solo con firma: sí se firman
  await s.enviar('evaluaciones/guardar', { ...firmada, valores: conFirma });
  const { id } = await s.enviar<{ id: number }>('evaluaciones/guardar', { ...firmada, motivo: laboral, aptitud: 'apto', valores: { ...conFirma, sv_presion_sistolica: 150, sv_presion_diastolica: 95 } });
  const l = await s.leer<{ items: { id: number; clasificacion: string }[] }>('evaluaciones/lista');
  expect(l.items.find((x) => x.id === id)?.clasificacion).toBe('referido');
});

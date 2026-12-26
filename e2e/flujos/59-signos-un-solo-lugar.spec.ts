/**
 * Flujo 59 · fcu-5 (docs/plan-flujo-clinico-unico.md, R3): los signos vitales de todas las tablas se leen juntos. La
 * tendencia del expediente suma la consulta y el certificado (el peso en libras pasa a kg) y no repite la nota que es un
 * control. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');

test('la tendencia del expediente junta las tomas de la consulta, el control y el certificado, sin repetir', async ({ request }) => {
  const s = await sesion(request);
  const p = await s.enviar('pacientes', { nombre: 'Signos', apellido: `Juntos ${letras()}`, sexo: 'M', telefono: `809560${String(1000 + Math.floor(Math.random() * 8999))}` });
  const pid = Number(p.id);
  const { id } = await s.enviar('consultorio/atender', { paciente_id: pid });
  const { version } = await s.leer(`consultorio/consulta?id=${id}`);
  const base = { id, version, medico_id: 9001, tipo_consulta: 'control', motivo_consulta: 'Control ficticio', diagnostico_nombre: 'Hipertensión esencial', signos: { presion_sistolica: 132, presion_diastolica: 84, peso: 80 } };
  await s.enviar('consultorio/finalizar', base);
  // Un certificado sin consulta, con el peso en libras
  await s.enviar('certificados/crear', { paciente_id: pid, tipo_certificado: 'buena_salud', idioma_certificado: 'es', medico_ref_id: 9001, apto: '1',
    sv_ta_sistolica: 118, sv_ta_diastolica: 76, sv_peso: 154.3, sv_peso_unidad: 'lbs' });

  const hc = (await s.leer(`consultorio/consulta?id=${id}`)).expediente.hc.id;
  const e = await s.leer(`historia/expediente?id=${hc}`);
  // El control también es una nota de evolución: su toma cuenta una sola vez
  expect(e.serie_signos).toHaveLength(2);
  expect(e.serie_signos).toEqual(expect.arrayContaining([
    expect.objectContaining({ origen: 'consulta', sistolica: 132, diastolica: 84, peso: 80 }),
    expect.objectContaining({ origen: 'certificado', sistolica: 118, diastolica: 76, peso: 70 }),
  ]));
});

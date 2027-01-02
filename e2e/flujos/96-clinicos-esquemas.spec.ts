/**
 * N3-03 (auditoría de seguridad): Médico-legales, Evaluación médica y Reporte de salud validan el cuerpo con un esquema. Se envía lo mismo
 * que mandan sus pantallas: «todo lo filtrado» borra solo eso, y lo firmado o emitido lleva lo que se mandó. Datos FICTICIOS (marca N306).
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { FIRMA_PACIENTE as FIRMA, sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const marca = String(Date.now()).slice(-8);

test('Médico-legales: pendiente, firma del representante con sus puntos, y borrar por filtro', async ({ request }) => {
  const s = await sesion(request);
  const plantilla = (x: string) => s.enviar<{ id: number }>('medico-legales/guardar_plantilla', { id: '', nombre: `N306 ${x} ${marca}`, slug: `n306-${x}-${marca}`, orden: '3', descripcion: 'N306',
    palabras_clave: 'n306', puntos: ['Entendí el procedimiento'], requiere_lectura: 1, contenido_html: '<p>Texto ficticio N306.</p>' });
  const a = (await plantilla('a')).id, b = (await plantilla('b')).id;
  const nuevo = (t: number) => s.enviar<{ doc_id: number }>('medico-legales/crear_pendiente', { patient_id: 1, template_id: t, procedimiento: '', medico_id: 9001 }).then((r) => r.doc_id);
  const doc = await nuevo(a), otro = await nuevo(b);
  const firma = { doc_id: doc, patient_id: 1, template_id: a, eval_id: '', medico_id: 9001, procedimiento: '', testigo_nombre: '', testigo_cedula: '', firma_testigo: '', modo_firma: 'paciente', lectura_seg: 42,
    firma_paciente: FIRMA, nombre_paciente_firmado: 'Paciente Ficticio', firmante_tipo: 'representante', firmante_nombre: 'N306 Representante', firmante_cedula: '001-0000000-1', firmante_parentesco: 'Madre' };
  expect(JSON.stringify(await s.enviar('medico-legales/firmar', { ...firma, puntos_confirmados: '[]' }, 400))).toContain('Falta confirmar');
  await s.enviar('medico-legales/firmar', { ...firma, puntos_confirmados: JSON.stringify(['Entendí el procedimiento']) });
  expect(sql(`SELECT concat_ws('|', firmante_tipo, firmante_nombre, firmante_parentesco, modo_firma, lectura_seg, medico_id) FROM documentos.medico_legales WHERE id = ${doc}`))
    .toBe('representante|N306 Representante|Madre|paciente|42|9001');
  await s.enviar('medico-legales/anular', { doc_id: doc, motivo: 'N306 prueba' });
  // «Todo lo filtrado» con el tipo elegido: el documento de la otra plantilla no se toca
  const r = await s.enviar<{ ids: number[] }>('medico-legales/papelera', { q: '', estado: '', tipo: String(a), proc: '', medico: '', desde: '', hasta: '', todos: 1, page: '', per: '' });
  expect(r.ids.map(Number)).toEqual([doc]);
  expect(sql(`SELECT deleted_at IS NULL FROM documentos.medico_legales WHERE id = ${otro}`)).toBe('t');
  await s.enviar('medico-legales/papelera', { ids: [otro] });
  for (const id of [a, b]) await s.enviar('medico-legales/plantilla_activa', { id, activo: false });
});

test('Evaluación médica y Reporte de salud: borrar por filtro, emitir con sus filtros y dar seguimiento', async ({ request }) => {
  const s = await sesion(request), total = () => Number(sql('SELECT count(*) FROM clinico.evaluaciones WHERE deleted_at IS NULL'));
  await s.enviar('empresas', { nombre: `N306 Empresa ${marca}` });
  const emp = Number(sql(`SELECT id FROM ocupacional.empresas WHERE nombre = 'N306 Empresa ${marca}'`));
  const cuerpo = { paciente_id: 1, medico_firma_id: 9001, vigencia_dias: 90, valores: { impresion_clinica: `N306 ${marca}`, firma_paciente_img: FIRMA }, extra: {}, motivo: { cat: ['laboral'], op: [], txt: {} },
    peso_unidad: 'kg', empresa_id: emp, actividad_fisica: '', aptitud: 'apto', estado: 'finalizado' };
  const ev = await s.enviar<{ id: number; codigo: string }>('evaluaciones/guardar', cuerpo);

  const rs = await s.enviar<{ id: number }>('reporte-salud/emitir', { filtros: { empresa: emp, desde: '', hasta: '', sexo: '', edad_desde: 0, edad_hasta: 0, estado: 'finalizado', todas: true, modo: 'interno' },
    medico_id: 9001, recomendaciones: [`N306 ${marca}`] });
  expect(sql(`SELECT concat_ws('|', empresa_id, modo, medico_id, filtros->>'todas', recomendaciones->>0) FROM ocupacional.reportes_salud WHERE id = ${rs.id}`)).toBe(`${emp}|interno|9001|true|N306 ${marca}`);
  await s.enviar('reporte-salud/emitir', { filtros: { desde: 'ayer' } }, 400);
  await s.enviar('reporte-salud/anular', { id: rs.id, motivo: 'N306 prueba' });
  await s.enviar('reporte-salud/seguimiento', { evaluacion_id: ev.id, accion: 'atender', nota: `N306 ${marca}` });
  expect(sql(`SELECT count(*) FROM ocupacional.rs_seguimiento WHERE evaluacion_id = ${ev.id} AND nota = 'N306 ${marca}'`)).toBe('1');

  await s.enviar('evaluaciones/reabrir', { id: ev.id, motivo: 'N306 prueba' });
  const antes = total();
  const r = await s.enviar<{ eliminados: number }>('evaluaciones/eliminar_todo', { tab: 'todas', q: ev.codigo, estado: '', medico: null, empresa: String(emp), desde: '', hasta: '' });
  expect(r.eliminados).toBe(1);
  expect(total()).toBe(antes - 1);
  for (const x of ['evaluaciones', 'medico-legales', 'reporte-salud', 'pacs']) await s.enviar(`${x}/no_existe`, {}, 404);
});

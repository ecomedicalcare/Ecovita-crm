import type { RespuestaEvalConsulta } from '@ecovita/shared';
import { tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { codigoNuevo } from '../evaluaciones/guardar';
import { puede, type Quien } from '../historia/comun';
import { consultaMia, err, exigirAtender, log } from './comun';

/**
 * Evaluación ocupacional desde la consulta (fcu-3b · N2): el médico la abre sin salir del Consultorio. Si la consulta ya
 * tiene una, la retoma; si la cita trae la «solicitada» por la Agenda, la liga; si no, la crea solicitada con el paciente,
 * su empresa y el médico de la consulta. El formulario la llena con la historia clínica y los signos de esta consulta.
 */
export async function evaluacionConsulta(q: Quien, i: Record<string, unknown>, p: Peticion): Promise<RespuestaEvalConsulta> {
  exigirAtender(q);
  if (!puede(q, 'puede_crear_evaluaciones')) throw err('No tienes permiso para crear evaluaciones médicas.', 403, 'sin_permiso');
  const c = await consultaMia(q, Number(i.consulta) || 0);
  if (!c.medico_id) throw err('Elige el médico de la consulta: es quien firma la evaluación.', 409, 'sin_medico');
  const r = await tx(async (cx) => {
    await cx.query('SELECT pg_advisory_xact_lock(4302, $1::int)', [c.id]);
    const ya = await uno<{ id: number }>(`SELECT id::int FROM clinico.evaluaciones WHERE consulta_id = :c AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { c: c.id }, cx);
    if (ya) return { id: ya.id, nueva: false, como: 'retomada' };
    const pac = (await uno<{ id: number; emp: number | null }>(`SELECT h.paciente_id::int AS id, pa.empresa_id::int AS emp FROM clinico.historias_clinicas h
        JOIN clinico.pacientes pa ON pa.id = h.paciente_id WHERE h.id = :h`, { h: c.historia_clinica_id }, cx))!;
    // La de la cita (Agenda) que nadie empezó se liga; una ya llenada o firmada de esa cita no se toca
    const deCita = c.cita_id ? await uno<{ id: number; estado: string }>(`SELECT id::int, estado FROM clinico.evaluaciones
        WHERE cita_id = :ci AND paciente_id = :p AND consulta_id IS NULL AND deleted_at IS NULL ORDER BY id LIMIT 1`, { ci: c.cita_id, p: pac.id }, cx) : undefined;
    if (deCita?.estado === 'solicitada') {
      await uno(`UPDATE clinico.evaluaciones SET consulta_id = :c, medico_firma_id = coalesce(medico_firma_id, :m) WHERE id = :id`, { c: c.id, m: c.medico_id, id: deCita.id }, cx);
      return { id: deCita.id, nueva: false, como: 'de la cita' };
    }
    const codigo = await codigoNuevo(cx);
    const n = (await uno<{ id: number }>(`INSERT INTO clinico.evaluaciones (codigo, paciente_id, cita_id, consulta_id, empresa_id, medico_firma_id, medico_usuario_id, estado, creado_por, creado_en)
      VALUES (:codigo, :p, :ci, :c, :emp, :m, :u, 'solicitada', :u, now()) RETURNING id::int`,
    { codigo, p: pac.id, ci: deCita ? null : c.cita_id, c: c.id, emp: pac.emp, m: c.medico_id, u: q.uid }, cx))!;
    return { id: n.id, nueva: true, como: codigo };
  });
  if (r.como !== 'retomada') await log(q, 'evaluacion_desde_consulta', `Evaluación ${r.nueva ? r.como : `#${r.id} (${r.como})`} abierta desde la consulta #${c.id}`, p, c.id);
  return { ok: true, id: r.id, nueva: r.nueva, msg: r.nueva ? 'Evaluación ocupacional abierta con la historia y los signos de la consulta.' : 'Evaluación ocupacional de esta consulta.' };
}

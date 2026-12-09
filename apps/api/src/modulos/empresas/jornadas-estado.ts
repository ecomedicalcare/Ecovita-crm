import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import type { Quien } from './acceso';
import { pj } from './jornadas';

/**
 * Cerrar o anular una jornada (empresas-4). Cerrar la da por terminada (lo atendido queda como está). Anular cancela las
 * citas que aún no se atendieron y anula sus evaluaciones «solicitadas» (sin datos todavía); lo ya atendido o firmado no se toca.
 */
async function jornada(empresa: number, id: number) {
  const j = await uno<{ nombre: string; estado: string }>('SELECT nombre, estado FROM ocupacional.jornadas WHERE id = :j AND empresa_id = :e AND deleted_at IS NULL', { j: id, e: empresa });
  if (!j) throw new HttpError(404, 'La jornada no existe o fue borrada.', 'no_encontrado');
  if (j.estado !== 'programada') throw new HttpError(409, `La jornada ya está ${j.estado}.`, 'estado');
  return j;
}

export async function cerrarJornada(q: Quien, empresa: number, id: number, p: Peticion) {
  if (!pj(q, 'puede_editar_citas')) throw new HttpError(403, 'Para cerrar una jornada necesitas editar citas.', 'sin_permiso');
  const j = await jornada(empresa, id);
  await ej(`UPDATE ocupacional.jornadas SET estado = 'cerrada', cerrado_por = :u, cerrado_en = now(), actualizado_en = now() WHERE id = :j`, { j: id, u: q.uid });
  await registrarLog(q.uid, 'cerrar_jornada', 'empresas', `Jornada «${j.nombre}» (#${id}) cerrada`, p, { referencia: empresa });
  return { ok: true, msg: 'Jornada cerrada.' };
}

export async function anularJornada(q: Quien, empresa: number, id: number, motivo: string, p: Peticion) {
  if (!pj(q, 'puede_cancelar_citas')) throw new HttpError(403, 'Para anular una jornada necesitas cancelar citas.', 'sin_permiso');
  const why = motivo.trim().slice(0, 200);
  if (why.length < 3) throw new HttpError(422, 'Escribe el motivo de la anulación.', 'validacion');
  const j = await jornada(empresa, id);
  const r = await tx(async (c) => {
    const ids = (await sel<{ id: number }>(`UPDATE agenda.citas c SET estado = 'cancelada', fecha_actualizacion = now()
       FROM ocupacional.jornada_empleados x WHERE x.jornada_id = :j AND c.id = x.cita_id AND c.deleted_at IS NULL AND c.estado IN ('pendiente', 'confirmada')
       RETURNING c.id::int AS id`, { j: id }, c)).map((x) => x.id);
    if (ids.length) await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio)
      SELECT unnest(:ids::bigint[]), :u, 'cancelar', 'cancelada', :t, now()`, { ids, u: q.uid, t: `Jornada anulada: ${why}` }, c);
    const citas = ids.length;
    const evals = await ej(`UPDATE clinico.evaluaciones v SET estado = 'anulado', actualizado_por = :u, actualizado_en = now()
       FROM ocupacional.jornada_empleados x WHERE x.jornada_id = :j AND v.id = x.evaluacion_id AND v.deleted_at IS NULL AND v.estado = 'solicitada'`, { j: id, u: q.uid }, c);
    await ej(`UPDATE ocupacional.jornadas SET estado = 'anulada', notas = trim(coalesce(notas, '') || E'\nAnulada: ' || :m), actualizado_en = now() WHERE id = :j`, { j: id, m: why }, c);
    return { citas, evals };
  });
  await registrarLog(q.uid, 'anular_jornada', 'empresas', `Jornada «${j.nombre}» (#${id}) anulada: ${why}. ${r.citas} cita(s) cancelada(s), ${r.evals} evaluación(es) anulada(s)`, p, { referencia: empresa });
  return { ok: true, msg: `Jornada anulada: ${r.citas} ${r.citas === 1 ? 'cita cancelada' : 'citas canceladas'}.` };
}

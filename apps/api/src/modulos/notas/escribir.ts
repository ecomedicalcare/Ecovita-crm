import { sel, uno } from '@/lib/pg';
import { volverDeLaPapelera } from '@/lib/borrado';
import type { Peticion } from '../acceso/registro';
import { CONTROL, DESDE, err, exigir, filtrosDe, log, puede, s, where, type Quien } from './comun';

/**
 * Escrituras de la lista (nota-evolucion-actions.php › anular, eliminar, eliminar_seleccion, eliminar_todo). Corrige del
 * CRM: anular solo notas firmadas (el PHP anulaba hasta borradores), la selección tiene tope y todo va con parámetros.
 */
type In = Record<string, unknown>;
const ELIM = 'puede_eliminar_evaluaciones';

export async function anularNota(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, ELIM), 'No tienes permiso para anular notas.');
  const id = Number(i.id) || 0, motivo = s(i.motivo).trim().slice(0, 500);
  if (!motivo) throw err('Indica el motivo de la anulación.');
  const n = await uno<{ codigo: string; estado: string; de_control: boolean }>('SELECT codigo, estado, de_control FROM clinico.notas_evolucion WHERE id = :id AND deleted_at IS NULL', { id });
  if (!n) throw err('Nota no encontrada.', 404, 'no_encontrado');
  if (n.de_control) throw err(CONTROL, 409, 'de_control');
  if (n.estado !== 'finalizado') throw err(n.estado === 'anulado' ? 'La nota ya está anulada.' : 'Solo se anulan notas firmadas; un borrador se envía a la papelera.', 409, 'estado');
  const r = await uno(`UPDATE clinico.notas_evolucion SET estado = 'anulado', motivo_anulacion = :m, anulado_en = now(), anulado_por = :u WHERE id = :id AND estado = 'finalizado' AND deleted_at IS NULL RETURNING id`, { id, m: motivo, u: q.uid });
  if (!r) throw err('La nota cambió mientras la anulabas. Ábrela otra vez.', 409, 'estado');
  await log(q, 'anular_nota', `Nota ${n.codigo} anulada: ${motivo}`, p, id);
  return { ok: true, msg: `Nota ${n.codigo} anulada.` };
}

async function papelera(q: Quien, ids: number[], motivo: string) {
  if (!ids.length) return [];
  return sel<{ id: number; codigo: string }>(`UPDATE clinico.notas_evolucion SET deleted_at = now(), deleted_by = :u, motivo_borrado = :m
    WHERE id = ANY(:ids::bigint[]) AND deleted_at IS NULL AND NOT de_control RETURNING id::int, codigo`, { ids, u: q.uid, m: motivo || null });
}

export async function eliminarNotas(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, ELIM), 'No tienes permiso para enviar notas a la papelera.');
  const motivo = s(i.motivo).trim().slice(0, 300);
  if (i.todo) {
    const f = filtrosDe((i.filtros ?? {}) as Record<string, unknown>), { where: w, p: pr } = where(f);
    const ids = (await sel<{ id: number }>(`SELECT n.id::int ${DESDE} WHERE ${w}`, pr)).map((x) => x.id);
    if (Number(i.total) !== ids.length) throw err(`El filtro ahora tiene ${ids.length} ${ids.length === 1 ? 'nota' : 'notas'}, no ${Number(i.total) || 0}. Actualiza la lista y vuelve a intentarlo.`, 409, 'cambio');
    const r = await papelera(q, ids, motivo);
    await log(q, 'eliminar_todo_notas', `${r.length === 1 ? '1 nota enviada' : `${r.length} notas enviadas`} a la papelera (filtro actual)`, p);
    return { ok: true, n: r.length, ids: r.map((x) => x.id), msg: `${r.length === 1 ? '1 nota enviada' : `${r.length} notas enviadas`} a la papelera.` };
  }
  const ids = (Array.isArray(i.ids) ? i.ids : [i.id]).map(Number).filter((x) => Number.isInteger(x) && x > 0);
  if (!ids.length) throw err('No se eligió ninguna nota.');
  if (ids.length > 200) throw err('Máximo 200 notas a la vez; usa «Eliminar todo el filtro…» para más.');
  const r = await papelera(q, ids, motivo);
  if (!r.length) throw err('Nota no encontrada.', 404, 'no_encontrado');
  await log(q, 'eliminar_nota', `${r.length === 1 ? `Nota ${r[0]!.codigo}` : `${r.length} notas`} enviada(s) a la papelera`, p, ids.length === 1 ? ids[0] : undefined);
  return { ok: true, n: r.length, ids: r.map((x) => x.id), msg: r.length === 1 ? `Nota ${r[0]!.codigo} enviada a la papelera.` : `${r.length} notas enviadas a la papelera.` };
}

/** Restaurar desde la Papelera general (pap-2). Sin revisar permisos: los revisa quien llama. */
export async function devolverNota(q: Quien, id: number, p: Peticion) {
  if (!(await volverDeLaPapelera('clinico.notas_evolucion', id))) return false;
  await log(q, 'restaurar_nota', `Nota #${id} de vuelta de la papelera`, p, id);
  return true;
}

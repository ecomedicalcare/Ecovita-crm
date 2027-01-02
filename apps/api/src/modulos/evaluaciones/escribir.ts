import { sel } from '@/lib/pg';
import { volverDeLaPapelera } from '@/lib/borrado';
import type { Peticion } from '../acceso/registro';
import { conTab, err, exigir, filtros, log, puede, s, type Quien } from './comun';

/**
 * Enviar a la papelera (eliminar_evaluacion, eliminar_masivo, eliminar_todo). Corrige del CRM: queda quién y por qué
 * (deleted_by, motivo_borrado) y cada borrado se anota en la bitácora con los códigos.
 */
const MOTIVO = 'Evaluación médica › lista';
const borrar = (ids: number[], uid: number) => sel<{ id: number; codigo: string }>(`UPDATE clinico.evaluaciones SET deleted_at = now(), deleted_by = :u, motivo_borrado = :m
  WHERE id = ANY(:ids) AND deleted_at IS NULL RETURNING id::int, coalesce(codigo, '') AS codigo`, { ids, u: uid, m: MOTIVO });
const codigos = (r: { id: number; codigo: string }[]) => r.slice(0, 20).map((x) => x.codigo || `#${x.id}`).join(', ') + (r.length > 20 ? '…' : '');

export async function eliminar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_evaluaciones'));
  const id = Number(i.id) || 0;
  if (id <= 0) throw err('ID inválido.');
  const r = await borrar([id], q.uid);
  if (!r.length) throw err('La evaluación ya no existe o ya está en la papelera.', 404, 'no_encontrado');
  await log(q, 'eliminar_evaluacion', `Evaluación ${codigos(r)} enviada a la papelera`, p, id);
  return { ok: true, eliminados: 1, msg: 'Evaluación enviada a la papelera.' };
}

export async function eliminarMasivo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_evaluaciones'));
  const ids = [...new Set((Array.isArray(i.ids) ? i.ids : s(i.ids).split(',')).map(Number).filter((x) => x > 0))];
  if (!ids.length) throw err('IDs no proporcionados.');
  if (ids.length > 100) throw err('Máximo 100 registros por operación masiva.');
  const r = await borrar(ids, q.uid);
  await log(q, 'eliminar_evaluaciones', `${r.length} evaluación(es) enviadas a la papelera: ${codigos(r)}`, p);
  return { ok: true, eliminados: r.length, ids: r.map((x) => x.id), msg: 'Enviadas a la papelera.' };
}

/** Todo lo que muestran la pestaña y los filtros actuales. */
export async function eliminarTodo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_evaluaciones'));
  const f = Object.fromEntries(Object.entries(i).map(([k, v]) => [k, v == null ? null : String(v)]));
  const { where, p: prm } = filtros(conTab(f));
  const r = await sel<{ id: number; codigo: string }>(`UPDATE clinico.evaluaciones e SET deleted_at = now(), deleted_by = :u, motivo_borrado = :m
    FROM clinico.pacientes p WHERE p.id = e.paciente_id AND ${where} RETURNING e.id::int, coalesce(e.codigo, '') AS codigo`, { ...prm, u: q.uid, m: `${MOTIVO} (todo el filtro)` });
  await log(q, 'eliminar_evaluaciones_filtro', `${r.length} evaluación(es) del filtro enviadas a la papelera: ${codigos(r)}`, p);
  return { ok: true, eliminados: r.length, ids: r.map((x) => x.id) };
}

/** Restaurar desde la Papelera general (pap-2). Sin revisar permisos: los revisa quien llama. */
export async function devolverEvaluacion(q: Quien, id: number, p: Peticion) {
  if (!(await volverDeLaPapelera('clinico.evaluaciones', id))) return false;
  await log(q, 'restaurar_evaluacion', `Evaluación #${id} de vuelta de la papelera`, p, id);
  return true;
}

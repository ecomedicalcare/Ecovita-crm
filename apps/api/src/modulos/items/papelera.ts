import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, idsDe, log, texto, type Quien } from './comun';

/**
 * Papelera de ítems (eliminar_item, eliminar_seleccion, reactivar_*, del CRM). Al salir o
 * volver un ítem, la numeración ITM se ordena sin huecos (resequenciarItems); lo que vuelve toma el siguiente número.
 * Borrar para siempre es solo de la Papelera general (pap-4): una sola regla para todos los módulos.
 */
async function resecuenciar(c: Cliente) {
  await ej(`UPDATE finanzas.items i SET numero_secuencial = x.k FROM (SELECT id, row_number() OVER (ORDER BY numero_secuencial NULLS LAST, id)::int AS k
    FROM finanzas.items WHERE deleted_at IS NULL) x WHERE x.id = i.id AND i.numero_secuencial IS DISTINCT FROM x.k`, {}, c);
}

export async function eliminarItems(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_items', 'No tienes permiso para eliminar ítems.');
  const ids = idsDe(i.ids ?? i.id), motivo = texto(i.motivo, 300);
  if (!ids.length) throw err('No se recibieron ítems.');
  const k = await tx(async (c) => {
    await ej("SELECT pg_advisory_xact_lock(hashtext('items_numero'))", {}, c);
    const r = await sel<{ nombre: string }>(`UPDATE finanzas.items SET deleted_at = now(), deleted_by = :u, motivo_borrado = nullif(:m, ''), estatus_antes = estatus, estatus = 'eliminado', activo = false
      WHERE id = ANY(:ids::bigint[]) AND deleted_at IS NULL RETURNING nombre`, { u: q.uid, m: motivo, ids }, c);
    if (r.length) await resecuenciar(c);
    return r;
  });
  if (!k.length) throw err('Ítem no encontrado o ya estaba eliminado.', 404, 'no_encontrado');
  await log(q, 'item_eliminar', k.length === 1 ? `Ítem a la papelera: ${k[0]!.nombre}` : `${k.length} ítem(s) a la papelera`, p, ids.length === 1 ? ids[0] : undefined);
  return { n: k.length, msg: k.length === 1 ? 'Ítem movido a la papelera.' : `${k.length} ítem(s) movido(s) a la papelera.` };
}

export async function restaurarItems(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_items', 'No tienes permiso para restaurar ítems.');
  const ids = idsDe(i.ids ?? i.id);
  if (!ids.length) throw err('No se recibieron ítems.');
  const k = await devolverItems(q, ids, p);
  return { n: k, msg: k === 1 ? 'Ítem reactivado.' : `${k} ítem(s) reactivado(s).` };
}
/** Vuelve como estaba: el que estaba inactivo sigue inactivo (Carlos, 1-ene-2027). Los permisos los revisa quien llama. */
export async function devolverItems(q: Quien, ids: number[], p: Peticion) {
  const k = await tx(async (c) => {
    await ej("SELECT pg_advisory_xact_lock(hashtext('items_numero'))", {}, c);
    let hechos = 0;
    for (const id of ids) {
      const r = await uno(`UPDATE finanzas.items SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL, archivado_en = NULL, estatus_antes = NULL,
          estatus = CASE WHEN estatus_antes = 'inactivo' THEN 'inactivo' ELSE 'activo' END, activo = estatus_antes IS DISTINCT FROM 'inactivo',
          numero_secuencial = (SELECT coalesce(max(numero_secuencial), 0) + 1 FROM finanzas.items WHERE deleted_at IS NULL) WHERE id = :id AND deleted_at IS NOT NULL RETURNING id`, { id }, c);
      if (r) hechos++;
    }
    return hechos;
  });
  if (!k) throw err('Ítem no encontrado en la papelera.', 404, 'no_encontrado');
  await log(q, 'item_restaurar', `${k} ítem(s) reactivado(s) desde la papelera`, p);
  return k;
}

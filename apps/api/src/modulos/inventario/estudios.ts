import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, log, n, s, texto, type Quien } from './comun';

/**
 * Insumos por estudio (inventario-4 · M3; I4 de Carlos): en Inventario se dice qué consume cada estudio (servicio de
 * Ítems), cuánto y de qué almacén. Al completar la cita se descuenta solo (consumo.ts). Aquí: lista de estudios con
 * cuántos insumos tienen, los insumos de uno y guardar la lista completa (lo que se quita queda con deleted_at).
 */
export interface EstudioInsumos { id: number; nombre: string; codigo: string; categoria: string; insumos: number }
export interface InsumoEstudio { id: number; articulo_id: number; codigo: string; nombre: string; unidad: string; cantidad: number; almacen_id: number | null; almacen: string; stock: number; costo: number }

export async function estudiosInsumos(q: string): Promise<EstudioInsumos[]> {
  const t = texto(q, 80);
  return sel<EstudioInsumos>(`SELECT i.id::int, coalesce(i.nombre, '') AS nombre, coalesce(i.codigo, '') AS codigo, coalesce(c.nombre, '') AS categoria,
      (SELECT count(*)::int FROM inventario.insumos_estudio x WHERE x.item_id = i.id AND x.deleted_at IS NULL) AS insumos
    FROM finanzas.items i LEFT JOIN finanzas.item_categorias c ON c.id = i.categoria_id
    WHERE i.deleted_at IS NULL AND coalesce(i.activo, true) AND coalesce(i.tipo_item, 'servicio') <> 'producto'
      ${t ? 'AND (sistema.sin_tildes(i.nombre) ILIKE sistema.sin_tildes(:q) OR i.codigo ILIKE :q OR c.nombre ILIKE :q)' : ''}
    ORDER BY (SELECT count(*) FROM inventario.insumos_estudio x WHERE x.item_id = i.id AND x.deleted_at IS NULL) > 0 DESC, c.nombre NULLS LAST, i.nombre LIMIT 300`, { q: `%${t}%` });
}

export async function insumosDe(itemId: number): Promise<InsumoEstudio[]> {
  return sel<InsumoEstudio>(`SELECT x.id::int, a.id::int AS articulo_id, a.codigo, a.nombre, coalesce(a.unidad, 'unidad') AS unidad, x.cantidad::float AS cantidad,
      x.almacen_id::int, coalesce(al.nombre, '') AS almacen, a.stock_actual::float AS stock, a.costo_unitario::float AS costo
    FROM inventario.insumos_estudio x JOIN inventario.articulos a ON a.id = x.articulo_id LEFT JOIN inventario.almacenes al ON al.id = x.almacen_id
    WHERE x.item_id = :id AND x.deleted_at IS NULL AND a.deleted_at IS NULL ORDER BY a.nombre`, { id: itemId });
}

export async function guardarInsumos(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_inventario');
  const item = Number(i.item_id) || 0;
  const lineas = (Array.isArray(i.lineas) ? i.lineas : []).slice(0, 60).map((x) => x as Record<string, unknown>)
    .map((l) => ({ a: Number(l.articulo_id) || 0, c: Math.round(n(l.cantidad) * 100) / 100, alm: Number(l.almacen_id) || null })).filter((l) => l.a > 0);
  if (lineas.some((l) => !(l.c > 0))) throw err('Cada insumo necesita una cantidad mayor que cero.');
  if (new Set(lineas.map((l) => l.a)).size !== lineas.length) throw err('Hay un artículo repetido: júntalo en una sola línea.');
  const est = await uno<{ nombre: string }>('SELECT nombre FROM finanzas.items WHERE id = :id AND deleted_at IS NULL', { id: item });
  if (!est) throw err('Ese estudio ya no existe.', 404, 'no_encontrado');
  await tx(async (c) => {
    await ej('UPDATE inventario.insumos_estudio SET deleted_at = now() WHERE item_id = :i AND deleted_at IS NULL AND NOT (articulo_id = ANY(:as::bigint[]))', { i: item, as: lineas.map((l) => l.a) }, c);
    for (const l of lineas) {
      if (!(await uno('SELECT 1 FROM inventario.articulos WHERE id = :id AND deleted_at IS NULL', { id: l.a }, c))) throw err('Un artículo de la lista ya no existe.');
      const ya = await uno<{ id: number }>('SELECT id::int FROM inventario.insumos_estudio WHERE item_id = :i AND articulo_id = :a AND deleted_at IS NULL', { i: item, a: l.a }, c);
      if (ya) await ej('UPDATE inventario.insumos_estudio SET cantidad = :c, almacen_id = :alm WHERE id = :id', { c: l.c, alm: l.alm, id: ya.id }, c);
      else await ej('INSERT INTO inventario.insumos_estudio (item_id, articulo_id, cantidad, almacen_id, creado_por) VALUES (:i, :a, :c, :alm, :u)', { i: item, a: l.a, c: l.c, alm: l.alm, u: q.uid }, c);
    }
  });
  await log(q, 'insumos_estudio', `Insumos del estudio «${s(est.nombre)}»: ${lineas.length} artículo(s)`, p, item);
  return { ok: true, msg: lineas.length ? `Guardado: «${s(est.nombre)}» consume ${lineas.length} insumo(s) al completarse.` : `«${s(est.nombre)}» ya no descuenta insumos.` };
}

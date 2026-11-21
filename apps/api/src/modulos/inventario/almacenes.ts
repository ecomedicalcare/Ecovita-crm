import type { AlmacenInv, LoteInv } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { HOY, err, exigir, log, n, s, texto, type Quien } from './comun';

/** Almacenes (M4) y lotes por almacén (M1): lista con lo que guarda cada uno, alta/edición/activar y los lotes de un artículo. */
export async function almacenesInv(todos = false): Promise<AlmacenInv[]> {
  return (await sel(`SELECT x.id::int, x.nombre, x.tipo, coalesce(x.area, '') AS area, x.activo,
      (SELECT count(DISTINCT l.articulo_id) FROM inventario.lotes l WHERE l.almacen_id = x.id AND l.cantidad > 0) AS articulos,
      (SELECT coalesce(sum(l.cantidad * a.costo_unitario), 0) FROM inventario.lotes l JOIN inventario.articulos a ON a.id = l.articulo_id WHERE l.almacen_id = x.id AND l.cantidad > 0) AS valor
    FROM inventario.almacenes x WHERE x.deleted_at IS NULL ${todos ? '' : 'AND x.activo'} ORDER BY (x.tipo = 'central') DESC, x.orden, x.nombre`))
    .map((r) => ({ id: Number(r.id), nombre: s(r.nombre), tipo: r.tipo === 'central' ? 'central' : 'area', area: s(r.area), activo: !!r.activo, articulos: n(r.articulos), valor: Math.round(n(r.valor) * 100) / 100 }));
}

export async function lotesInv(aid: number, alm = 0): Promise<LoteInv[]> {
  return (await sel(`SELECT l.id::int, l.articulo_id::int, l.almacen_id::int, x.nombre AS almacen, l.lote, l.vencimiento::text AS v, (l.vencimiento - ${HOY})::int AS d, l.cantidad, l.costo_unitario
    FROM inventario.lotes l JOIN inventario.almacenes x ON x.id = l.almacen_id WHERE l.articulo_id = :aid AND l.cantidad > 0 ${alm ? 'AND l.almacen_id = :alm' : ''}
    ORDER BY (x.tipo = 'central') DESC, x.nombre, l.vencimiento NULLS LAST, l.id`, { aid, alm }))
    .map((r) => ({ id: Number(r.id), articulo_id: Number(r.articulo_id), almacen_id: Number(r.almacen_id), almacen: s(r.almacen), lote: s(r.lote), vencimiento: r.v ? s(r.v) : null,
      dias_vence: r.d == null ? null : Number(r.d), cantidad: n(r.cantidad), costo: n(r.costo_unitario) }));
}

/** Existencia de varios artículos en un almacén (para la lista filtrada, el conteo y los reportes). */
export async function existenciaEn(alm: number, ids: number[]): Promise<Map<number, number>> {
  if (!alm || !ids.length) return new Map();
  const r = await sel<{ a: number; t: string }>('SELECT articulo_id::int AS a, sum(cantidad) AS t FROM inventario.lotes WHERE almacen_id = :alm AND articulo_id = ANY(:ids::bigint[]) GROUP BY 1', { alm, ids });
  return new Map(r.map((x) => [x.a, n(x.t)]));
}

export async function guardarAlmacen(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_inventario');
  const id = Number(i.id) || 0, nombre = texto(i.nombre, 80), area = texto(i.area, 60), activo = i.activo !== false;
  if (!nombre) throw err('Escribe el nombre del almacén.');
  const dup = await uno('SELECT id FROM inventario.almacenes WHERE lower(nombre) = lower(:n) AND id <> :id AND deleted_at IS NULL', { n: nombre, id });
  if (dup) throw err(`Ya existe un almacén llamado «${nombre}».`, 409, 'duplicado');
  if (id) {
    const x = await uno('SELECT tipo FROM inventario.almacenes WHERE id = :id AND deleted_at IS NULL', { id });
    if (!x) throw err('Almacén no encontrado.', 404, 'no_encontrado');
    if (!activo && x.tipo === 'central') throw err('El almacén central no se puede desactivar.');
    if (!activo && n((await uno('SELECT coalesce(sum(cantidad), 0) AS t FROM inventario.lotes WHERE almacen_id = :id', { id }))?.t) > 0)
      throw err('Ese almacén todavía tiene existencias: transfiérelas antes de desactivarlo.', 409, 'con_stock');
    await ej('UPDATE inventario.almacenes SET nombre = :nombre, area = nullif(:area, \'\'), activo = :activo WHERE id = :id', { nombre, area, activo, id });
  } else {
    await ej(`INSERT INTO inventario.almacenes (nombre, area, orden) VALUES (:nombre, nullif(:area, ''), coalesce((SELECT max(orden) + 1 FROM inventario.almacenes), 1))`, { nombre, area });
  }
  await log(q, id ? 'editar' : 'crear', `Almacén «${nombre}» ${id ? 'actualizado' : 'creado'}`, p, id || undefined);
  return { msg: id ? 'Almacén actualizado.' : `Almacén «${nombre}» creado.` };
}

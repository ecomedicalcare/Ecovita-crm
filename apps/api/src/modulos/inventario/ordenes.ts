import type { EstadoOC, LineaOC, OrdenCompra, OrdenCompraDet, PaginaOC } from '@ecovita/shared';
import { sel, uno, type Cliente } from '@/lib/pg';
import { err, n, s, type Quien } from './comun';

/**
 * Órdenes de compra (compras.ordenes), inventario-3 · M2: lista con conteo por estado, detalle con lo pedido, lo recibido y
 * lo pendiente por línea, y las entradas (ENT-) con que se recibió. Las escrituras están en ordenes-escribir.ts.
 */
const POR = 15;
const COLS = `o.id::int, o.numero, o.estado, o.proveedor_id::int, p.nombre AS proveedor, coalesce(p.rnc, '') AS prnc, coalesce(p.telefono, '') AS ptel, coalesce(p.correo, '') AS pcorreo,
  o.almacen_id::int, coalesce(al.nombre, '') AS almacen, o.fecha_esperada::text, coalesce(o.notas, '') AS notas, o.total, coalesce(o.creado_por_nombre, '') AS creado_por,
  o.creado_en, o.enviada_en, o.cerrada_en, coalesce(o.motivo_cancelacion, '') AS motivo,
  (SELECT count(*)::int FROM compras.orden_lineas l WHERE l.orden_id = o.id) AS lineas_n,
  (SELECT count(*)::int FROM compras.orden_lineas l WHERE l.orden_id = o.id AND l.recibida < l.cantidad) AS pendiente_n,
  coalesce((SELECT array_agg(d.numero ORDER BY d.id) FROM inventario.documentos d WHERE d.orden_id = o.id AND d.deleted_at IS NULL), '{}') AS entradas`;
const DESDE = 'FROM compras.ordenes o JOIN finanzas.contactos p ON p.id = o.proveedor_id LEFT JOIN inventario.almacenes al ON al.id = o.almacen_id';
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

export function filaOC(r: Record<string, unknown>): OrdenCompra {
  return { id: Number(r.id), numero: s(r.numero), estado: s(r.estado) as EstadoOC, proveedor_id: Number(r.proveedor_id), proveedor: s(r.proveedor), proveedor_rnc: s(r.prnc),
    proveedor_tel: s(r.ptel), proveedor_correo: s(r.pcorreo), almacen_id: r.almacen_id == null ? null : Number(r.almacen_id), almacen: s(r.almacen),
    fecha_esperada: r.fecha_esperada ? s(r.fecha_esperada) : null, notas: s(r.notas), total: n(r.total), lineas_n: n(r.lineas_n), pendiente_n: n(r.pendiente_n),
    creado_por: s(r.creado_por), creado_en: iso(r.creado_en)!, enviada_en: iso(r.enviada_en), cerrada_en: iso(r.cerrada_en), motivo_cancelacion: s(r.motivo), entradas: (r.entradas as string[]) ?? [] };
}

export async function ordenesInv(f: { estado: string; q: string; proveedor: number }, page: number): Promise<PaginaOC> {
  const w = ['o.deleted_at IS NULL'], p: Record<string, unknown> = {};
  if (f.estado === 'abiertas') w.push("o.estado IN ('borrador', 'enviada', 'parcial')");
  else if (['borrador', 'enviada', 'parcial', 'recibida', 'cancelada'].includes(f.estado)) { w.push('o.estado = :e'); p.e = f.estado; }
  if (f.q) { w.push('(o.numero ILIKE :q OR p.nombre ILIKE :q OR EXISTS (SELECT 1 FROM compras.orden_lineas l JOIN inventario.articulos a ON a.id = l.articulo_id WHERE l.orden_id = o.id AND (a.nombre ILIKE :q OR a.codigo ILIKE :q)))'); p.q = `%${f.q}%`; }
  if (f.proveedor) { w.push('o.proveedor_id = :pv'); p.pv = f.proveedor; }
  const where = w.join(' AND ');
  const total = n((await uno<{ c: number }>(`SELECT count(*)::int AS c ${DESDE} WHERE ${where}`, p))?.c);
  const pages = Math.max(1, Math.ceil(total / POR)), pg = Math.min(pages, Math.max(1, page)), off = (pg - 1) * POR;
  const rows = await sel(`SELECT ${COLS} ${DESDE} WHERE ${where} ORDER BY CASE o.estado WHEN 'borrador' THEN 0 WHEN 'enviada' THEN 1 WHEN 'parcial' THEN 2 ELSE 3 END, o.creado_en DESC LIMIT ${POR} OFFSET ${off}`, p);
  const cs = await sel<{ estado: string; c: number }>(`SELECT o.estado, count(*)::int AS c FROM compras.ordenes o WHERE o.deleted_at IS NULL GROUP BY 1`);
  const conteo = { borrador: 0, enviada: 0, parcial: 0, recibida: 0, cancelada: 0, abiertas: 0, todas: 0 } as PaginaOC['conteo'];
  for (const c of cs) { conteo[c.estado as EstadoOC] = c.c; conteo.todas += c.c; if (['borrador', 'enviada', 'parcial'].includes(c.estado)) conteo.abiertas += c.c; }
  return { items: rows.map(filaOC), total, page: pg, pages, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR), conteo };
}

export async function lineasOC(id: number, c?: Cliente): Promise<LineaOC[]> {
  const rows = await sel(`SELECT l.id::int, l.articulo_id::int, a.codigo, a.nombre, coalesce(a.unidad, 'unidad') AS unidad, l.cantidad, l.recibida, l.costo_unitario
    FROM compras.orden_lineas l JOIN inventario.articulos a ON a.id = l.articulo_id WHERE l.orden_id = :id ORDER BY l.orden, l.id`, { id }, c);
  return rows.map((r) => ({ id: Number(r.id), articulo_id: Number(r.articulo_id), codigo: s(r.codigo), nombre: s(r.nombre), unidad: s(r.unidad), cantidad: n(r.cantidad),
    recibida: n(r.recibida), pendiente: Math.max(0, Math.round((n(r.cantidad) - n(r.recibida)) * 100) / 100), costo_unitario: n(r.costo_unitario),
    subtotal: Math.round(n(r.cantidad) * n(r.costo_unitario) * 100) / 100 }));
}

export async function ordenInv(_q: Quien, id: number): Promise<OrdenCompraDet> {
  const r = await uno(`SELECT ${COLS} ${DESDE} WHERE o.id = :id AND o.deleted_at IS NULL`, { id });
  if (!r) throw err('Orden de compra no encontrada.', 404, 'no_encontrado');
  return { ...filaOC(r), lineas: await lineasOC(id) };
}

import type { CategoriaItem, FiltrosItem, ItemDet, OpcionesItems, PaginaItems, PrefsItems, PulsoItems, SubcategoriaItem, UnidadItem } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfg } from '../acceso/config';
import { COLS, INV, JOINS, ORDEN_SQL, VIVO, err, filaItem, n, puede, s, whereItems, type Quien } from './comun';

/** Lecturas de Ítems: lista (get_lista), pulso, ficha (get_item) y catálogos para filtros y formulario. */
export async function listarItems(f: FiltrosItem, page: number, papelera = false): Promise<PaginaItems> {
  const per = [12, 24, 48, 96].includes(f.per) ? f.per : 24, { where, p } = whereItems(f, papelera);
  const total = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${where}`, p))?.n ?? 0);
  const pages = Math.max(1, Math.ceil(total / per)), pg = Math.min(Math.max(1, page), pages), off = (pg - 1) * per;
  const orden = papelera ? 'i.deleted_at DESC' : ORDEN_SQL[f.orden] ?? ORDEN_SQL.codigo;
  const rows = await sel(`SELECT ${COLS}${papelera ? `, coalesce(i.motivo_borrado, '') AS motivo,
      coalesce((SELECT coalesce(nullif(us.nombre, ''), us.usuario) FROM seguridad.usuarios us WHERE us.id = i.deleted_by), '') AS borrado_por` : ''}
    ${JOINS} WHERE ${where} ORDER BY ${orden} LIMIT ${per} OFFSET ${off}`, p);
  return { items: await Promise.all(rows.map(filaItem)), total, page: pg, per_page: per, pages, desde_n: total ? off + 1 : 0, hasta_n: Math.min(off + per, total) };
}

export async function pulsoItems(): Promise<PulsoItems> {
  const r = await uno<Record<string, unknown>>(`SELECT
      count(*) FILTER (WHERE ${VIVO})::int AS total, count(*) FILTER (WHERE ${VIVO} AND i.tipo_item = 'servicio')::int AS servicios,
      count(*) FILTER (WHERE ${VIVO} AND i.tipo_item = 'producto')::int AS productos, count(*) FILTER (WHERE ${VIVO} AND i.estatus = 'activo')::int AS activos,
      count(*) FILTER (WHERE ${VIVO} AND i.estatus = 'inactivo')::int AS inactivos, count(*) FILTER (WHERE ${VIVO} AND coalesce(i.precio, 0) <= 0)::int AS sin_precio,
      count(*) FILTER (WHERE ${VIVO} AND i.tipo_item = 'producto' AND i.stock_actual <= i.stock_minimo AND ${INV})::int AS stock_bajo,
      count(*) FILTER (WHERE ${VIVO} AND i.tipo_item = 'producto' AND i.stock_actual <= 0 AND ${INV})::int AS agotados,
      count(*) FILTER (WHERE ${VIVO} AND i.tipo_item = 'producto' AND ${INV})::int AS inv_total,
      coalesce(sum(i.stock_actual * i.costo_promedio) FILTER (WHERE ${VIVO} AND i.tipo_item = 'producto'), 0)::float AS valor_inv,
      coalesce(avg(i.precio) FILTER (WHERE ${VIVO} AND i.estatus = 'activo' AND i.tipo_item = 'servicio' AND i.precio > 0), 0)::float AS precio_prom,
      count(*) FILTER (WHERE i.deleted_at IS NOT NULL)::int AS papelera, max(i.actualizado_en) FILTER (WHERE ${VIVO}) AS actualizado
    FROM finanzas.items i`) ?? {};
  const cats = await sel<{ id: number; nombre: string; n: number }>(`SELECT c.id::int, c.nombre, count(i.id)::int AS n FROM finanzas.item_categorias c
    JOIN finanzas.items i ON i.categoria_id = c.id AND ${VIVO} WHERE c.deleted_at IS NULL GROUP BY c.id, c.nombre, c.orden ORDER BY n DESC, c.orden, c.nombre`);
  const sinCat = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${VIVO} AND i.categoria_id IS NULL`))?.n ?? 0);
  return { n: { total: n(r.total), servicios: n(r.servicios), productos: n(r.productos), activos: n(r.activos), inactivos: n(r.inactivos), sin_precio: n(r.sin_precio),
    stock_bajo: n(r.stock_bajo), agotados: n(r.agotados), inv_total: n(r.inv_total), valor_inv: n(r.valor_inv), precio_prom: n(r.precio_prom), papelera: n(r.papelera),
    actualizado: r.actualizado ? new Date(r.actualizado as string).toISOString() : null }, categorias: cats, sin_categoria: sinCat };
}

export async function itemDet(id: number): Promise<ItemDet> {
  const r = await uno<Record<string, unknown>>(`SELECT ${COLS}, i.cuenta_compra_id::int, i.cuenta_venta_id::int, i.cuenta_costo_id::int,
      (SELECT cu.codigo || ' — ' || cu.nombre FROM contabilidad.cuentas cu WHERE cu.id = i.cuenta_compra_id) AS cuenta_compra,
      (SELECT cu.codigo || ' — ' || cu.nombre FROM contabilidad.cuentas cu WHERE cu.id = i.cuenta_venta_id) AS cuenta_venta,
      (SELECT cu.codigo || ' — ' || cu.nombre FROM contabilidad.cuentas cu WHERE cu.id = i.cuenta_costo_id) AS cuenta_costo
    ${JOINS} WHERE i.id = :id`, { id });
  if (!r) throw err('Ítem no encontrado.', 404, 'no_encontrado');
  const num = (k: string) => (r[k] == null ? null : Number(r[k]));
  return { ...(await filaItem(r)), cuenta_compra_id: num('cuenta_compra_id'), cuenta_venta_id: num('cuenta_venta_id'), cuenta_costo_id: num('cuenta_costo_id'),
    cuenta_compra: s(r.cuenta_compra), cuenta_venta: s(r.cuenta_venta), cuenta_costo: s(r.cuenta_costo) };
}

const ORDENES = ['codigo', 'nombre', 'categoria', 'precio_d', 'precio_a', 'stock', 'recientes'];
/** Preferencias de Configuraciones › Ítems (item_*); sin guardar, los valores de siempre. */
export async function prefsItems(editar: boolean): Promise<PrefsItems> {
  const t = async (k: string, d: string) => s(await cfg(k, d)) || d;
  const orden = await t('item_orden_defecto', 'codigo'), per = Number(await t('item_por_pagina', '24'));
  return { vista: (await t('item_vista_defecto', 'tabla')) === 'mosaico' ? 'mosaico' : 'tabla', per: [12, 24, 48, 96].includes(per) ? per : 24,
    orden: (ORDENES.includes(orden) ? orden : 'codigo') as PrefsItems['orden'], modo: (await t('item_orden_modo', 'intercambiar')) === 'correr' ? 'correr' : 'intercambiar',
    arrastre: editar && (await t('item_arrastre', '1')) !== '0', confirmar: (await t('item_arrastre_confirmar', '0')) === '1',
    nuevo: { tipo_item: (await t('item_tipo_defecto', 'servicio')) === 'producto' ? 'producto' : 'servicio',
      itbis_pct: Math.max(0, Math.min(100, Number(await t('item_itbis_defecto', '0')) || 0)), duracion_minutos: Math.max(0, Number(await t('item_duracion_defecto', '30')) || 0),
      categoria_id: Number(await t('item_categoria_defecto', '0')) || 0, unidad_id: Number(await t('item_unidad_defecto', '0')) || 0 } };
}

export async function opcionesItems(q: Quien): Promise<OpcionesItems> {
  const perm = { crear: puede(q, 'puede_crear_items'), editar: puede(q, 'puede_editar_items'), cfg: puede(q, 'puede_cfg_estudios') };
  const [categorias, subcategorias, unidades, cuentas] = await Promise.all([
    sel<CategoriaItem>(`SELECT c.id::int, c.nombre, coalesce(c.tipo_item, 'servicio') AS tipo_item, coalesce(c.orden, 0)::int AS orden, coalesce(c.activo, true) AS activo,
        (SELECT count(*)::int FROM finanzas.items i WHERE i.categoria_id = c.id AND ${VIVO}) AS items FROM finanzas.item_categorias c WHERE c.deleted_at IS NULL ORDER BY c.orden, c.nombre`),
    sel<SubcategoriaItem>(`SELECT sc.id::int, sc.categoria_id::int, sc.nombre, coalesce(sc.pacs_modalidad, '') AS pacs_modalidad, coalesce(sc.activo, true) AS activo, coalesce(c.nombre, '') AS categoria,
        (SELECT count(*)::int FROM finanzas.items i WHERE i.subcategoria_id = sc.id AND ${VIVO}) AS items FROM finanzas.item_subcategorias sc
        LEFT JOIN finanzas.item_categorias c ON c.id = sc.categoria_id WHERE sc.deleted_at IS NULL ORDER BY c.orden, c.nombre, sc.nombre`),
    sel<UnidadItem>(`SELECT u.id::int, u.nombre, coalesce(u.abreviatura, '') AS abreviatura, coalesce(u.es_inventariable, false) AS es_inventariable, coalesce(u.activo, true) AS activo,
        (SELECT count(*)::int FROM finanzas.items i WHERE i.unidad_id = u.id AND ${VIVO}) AS items FROM finanzas.item_unidades u WHERE u.deleted_at IS NULL ORDER BY u.nombre`),
    sel<{ id: number; codigo: string; nombre: string }>(`SELECT id::int, coalesce(codigo, '') AS codigo, nombre FROM contabilidad.cuentas
        WHERE deleted_at IS NULL AND coalesce(permite_movimiento, true) ORDER BY codigo LIMIT 1000`).catch(() => []),
  ]);
  const sig = Number((await uno<{ n: number }>(`SELECT coalesce(max(numero_secuencial), 0)::int + 1 AS n FROM finanzas.items i WHERE ${VIVO}`))?.n ?? 1);
  const recursos = await sel<{ id: number; nombre: string; tipo: 'sala' | 'equipo' }>(`SELECT id::int, nombre, tipo FROM agenda.recursos WHERE activo AND deleted_at IS NULL ORDER BY tipo DESC, nombre`).catch(() => []);
  return { perm, categorias, subcategorias, unidades, cuentas, prefs: await prefsItems(perm.editar), siguiente: sig, recursos };
}

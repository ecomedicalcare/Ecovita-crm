import { codigoItm, tienePermiso, type AccessClaims, type FiltrosItem, type ItemCat, type ItemDet, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { leerArchivo, TIPOS } from '@/lib/archivos';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Piezas comunes de Ítems (item-actions.php del CRM; ficha en docs/modulos/item.md). La papelera es `deleted_at`
 * (el CRM usaba estatus «eliminado»: se mantiene igual para que la Agenda y la migración lo sigan viendo).
 */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const exigir = (q: Quien, p: PermisoPedido, msg = 'No tienes permiso para esta acción.') => { if (!puede(q, p)) throw new HttpError(403, msg, 'sin_permiso'); };
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'items', desc, p, { referencia: ref });
export const s = (v: unknown) => (v == null ? '' : String(v));
export const n = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? 0 : Number(v));
export const texto = (v: unknown, max = 200) => s(v).replace(/<[^>]*>/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
export const idsDe = (v: unknown, max = 500) => [...new Set((Array.isArray(v) ? v : s(v).split(',')).map(Number).filter((x) => Number.isInteger(x) && x > 0))].slice(0, max);

export const VIVO = 'i.deleted_at IS NULL';
/** Unidad inventariable (para «Stock bajo», el pulso y la ficha). */
export const INV = 'EXISTS (SELECT 1 FROM finanzas.item_unidades u2 WHERE u2.id = i.unidad_id AND u2.es_inventariable)';
export const COLS = `i.id::int, coalesce(i.numero_secuencial, 0)::int AS numero, i.nombre, coalesce(i.tipo_item, 'servicio') AS tipo_item, coalesce(i.descripcion, '') AS descripcion,
  coalesce(i.precio, 0)::float AS precio, coalesce(i.itbis_pct, 0)::float AS itbis_pct, coalesce(i.sku, '') AS sku, coalesce(i.codigo_barra, '') AS codigo_barra,
  coalesce(i.referencia, '') AS referencia, coalesce(i.marca, '') AS marca, coalesce(i.estatus, 'activo') AS estatus, i.imagen_path,
  coalesce(i.stock_actual, 0)::float AS stock_actual, coalesce(i.stock_minimo, 0)::float AS stock_minimo, coalesce(i.costo_promedio, 0)::float AS costo_promedio,
  i.categoria_id::int, i.subcategoria_id::int, i.unidad_id::int, coalesce(i.duracion_minutos, 0)::int AS duracion_minutos, i.requiere_cita, i.recurso_id::int,
  i.web_visible, coalesce(i.web_categoria, '') AS web_categoria, coalesce(i.web_preparacion, '') AS web_preparacion, i.web_destacado, i.mapeo_region, i.vascular_region, i.vascular_sistema, i.actualizado_en,
  coalesce(c.nombre, '') AS categoria, coalesce(sc.nombre, '') AS subcategoria, coalesce(u.nombre, '') AS unidad, coalesce(u.abreviatura, '') AS unidad_abrev,
  coalesce(u.es_inventariable, false) AS inventariable, i.deleted_at`;
export const JOINS = `FROM finanzas.items i LEFT JOIN finanzas.item_categorias c ON c.id = i.categoria_id
  LEFT JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id LEFT JOIN finanzas.item_unidades u ON u.id = i.unidad_id`;

/** WHERE de la lista, del ZIP y del Excel (construirWhereItems del CRM). */
export function whereItems(f: Partial<FiltrosItem>, papelera = false) {
  const w = [papelera ? 'i.deleted_at IS NOT NULL' : VIVO], p: Record<string, unknown> = {};
  const q = texto(f.q, 100);
  if (q) {
    p.q = `%${q}%`;
    const num = /^(?:itm-?)?0*(\d{1,7})$/i.exec(q);
    w.push(`(sistema.sin_tildes(i.nombre) ILIKE sistema.sin_tildes(:q) OR i.sku ILIKE :q OR i.codigo_barra ILIKE :q OR i.referencia ILIKE :q${num ? ' OR i.numero_secuencial = :num' : ''})`);
    if (num) p.num = Number(num[1]);
  }
  if (!papelera) {
    if (f.vista === 'servicio' || f.vista === 'producto') { w.push('i.tipo_item = :tipo'); p.tipo = f.vista; }
    if (f.categoria) { w.push('i.categoria_id = :cat'); p.cat = f.categoria; }
    if (f.subcategoria) { w.push('i.subcategoria_id = :sub'); p.sub = f.subcategoria; }
    if (f.unidad) { w.push('i.unidad_id = :uni'); p.uni = f.unidad; }
    if (f.estado) { w.push('i.estatus = :est'); p.est = f.estado; }
    if (f.vista === 'stock_bajo') w.push(`i.tipo_item = 'producto' AND i.stock_actual <= i.stock_minimo AND ${INV}`);
    if (f.vista === 'sin_precio') w.push('(i.precio IS NULL OR i.precio <= 0)');
  }
  return { where: w.join(' AND '), p };
}
export const ORDEN_SQL: Record<string, string> = {
  codigo: 'i.numero_secuencial ASC NULLS LAST, i.id', nombre: 'i.nombre ASC', precio_d: 'i.precio DESC NULLS LAST, i.nombre', precio_a: 'i.precio ASC NULLS FIRST, i.nombre',
  categoria: 'c.orden ASC NULLS LAST, c.nombre ASC, i.nombre ASC', recientes: 'i.actualizado_en DESC NULLS LAST, i.id DESC',
  stock: "(i.tipo_item = 'producto') DESC, (i.stock_actual - i.stock_minimo) ASC, i.nombre ASC",
};

/** Imagen: las subidas a Ecognia van en la carpeta privada («ecognia:<ruta>») y se entregan incrustadas; las del CRM, su ruta. */
const PREFIJO = 'ecognia:';
export async function imagenPara(ruta: unknown): Promise<string | null> {
  const r = s(ruta);
  if (!r) return null;
  if (!r.startsWith(PREFIJO)) return r;
  const rel = r.slice(PREFIJO.length), ext = rel.split('.').pop() ?? 'png';
  try { return `data:${TIPOS[ext] ?? 'image/png'};base64,${(await leerArchivo(rel)).toString('base64')}`; } catch { return null; }
}
export const conPrefijo = (rel: string) => PREFIJO + rel;

export async function filaItem(r: Record<string, unknown>): Promise<ItemCat> {
  const est = r.deleted_at ? 'eliminado' : s(r.estatus) === 'inactivo' ? 'inactivo' : 'activo';
  return {
    id: Number(r.id), numero: n(r.numero), codigo: codigoItm(n(r.numero)), nombre: s(r.nombre), tipo_item: s(r.tipo_item) === 'producto' ? 'producto' : 'servicio',
    descripcion: s(r.descripcion), precio: n(r.precio), itbis_pct: n(r.itbis_pct), sku: s(r.sku), codigo_barra: s(r.codigo_barra), referencia: s(r.referencia), marca: s(r.marca),
    estatus: est, imagen: await imagenPara(r.imagen_path), stock_actual: n(r.stock_actual), stock_minimo: n(r.stock_minimo), costo_promedio: n(r.costo_promedio),
    categoria_id: r.categoria_id == null ? null : Number(r.categoria_id), subcategoria_id: r.subcategoria_id == null ? null : Number(r.subcategoria_id),
    unidad_id: r.unidad_id == null ? null : Number(r.unidad_id), duracion_minutos: n(r.duracion_minutos), requiere_cita: !!r.requiere_cita, recurso_id: r.recurso_id == null ? null : Number(r.recurso_id),
    web_visible: !!r.web_visible, web_categoria: s(r.web_categoria), web_preparacion: s(r.web_preparacion), web_destacado: !!r.web_destacado, mapeo_region: (r.mapeo_region as ItemDet['mapeo_region']) ?? null,
    vascular_region: (r.vascular_region as ItemDet['vascular_region']) ?? null, vascular_sistema: (r.vascular_sistema as ItemDet['vascular_sistema']) ?? null,
    actualizado_en: r.actualizado_en ? new Date(r.actualizado_en as string).toISOString() : null, categoria: s(r.categoria), subcategoria: s(r.subcategoria),
    unidad: s(r.unidad), unidad_abrev: s(r.unidad_abrev), inventariable: !!r.inventariable,
    ...(r.deleted_at ? { borrado_en: new Date(r.deleted_at as string).toISOString(), borrado_por: s(r.borrado_por), motivo: s(r.motivo) } : {}),
  };
}

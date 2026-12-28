import { AREAS_INV0, UNIDADES_INV0, catInfo, type ArticuloInv, estadoInv, nivelInv, sugeridoInv, tienePermiso, type AccessClaims, type FiltrosInv, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { cfg, cfgNum } from '../acceso/config';
import { registrarLog } from '../perfil/registro';

/**
 * Piezas comunes de Inventario médico (inventario-actions.php del CRM; plan en docs/modulos/inventario.md). Todo con
 * parámetros; la configuración (días por vencer, factor de reposición, áreas, unidades) sale de Configuraciones.
 */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const exigir = (q: Quien, p: PermisoPedido, msg = 'No tienes permiso para esta acción.') => { if (!puede(q, p)) throw new HttpError(403, msg, 'sin_permiso'); };
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'inventario', desc, p, { referencia: ref });
export const s = (v: unknown) => (v == null ? '' : String(v));
export const n = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? 0 : Number(v));
export const nn = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
export const texto = (v: unknown, max = 200) => s(v).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
export const fecha = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(s(v)) && !Number.isNaN(Date.parse(s(v))) ? s(v) : null);
export const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;

const lista = async (clave: string, base: string[]) => {
  const v = await cfg(clave, null);
  const arr = Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? (v.trim().startsWith('[') ? (JSON.parse(v) as unknown[]) : v.split(/\r?\n|,/)) : [];
  const out = arr.map((x) => s(x).trim()).filter(Boolean);
  return out.length ? out : base;
};
export async function ajustesInv() {
  return { dias_vencer: await cfgNum('inv_dias_por_vencer', 60, 7, 365), factor: await cfgNum('inv_factor_por_reponer', 1.5, 1.1, 5),
    areas: await lista('inv_areas', AREAS_INV0).catch(() => AREAS_INV0), unidades: await lista('inv_unidades', UNIDADES_INV0).catch(() => UNIDADES_INV0) };
}
export type AjustesInv = Awaited<ReturnType<typeof ajustesInv>>;

/** ¿Alguna vez tuvo existencias? (REG del CRM) y su valor. */
export const REG = '(a.stock_actual > 0 OR a.entradas_total > 0 OR a.stock_inicial > 0)';
export const VAL = '(a.stock_actual * a.costo_unitario)';
/** Salidas que cuentan como consumo real (consumo de un área o uso en estudios; las viejas sin motivo también). */
export const CONSUMO = "(m.tipo = 'salida' AND m.deleted_at IS NULL AND (m.subtipo IS NULL OR m.subtipo IN ('consumo', 'estudio')))";
/** Consumo de 30 días y último movimiento por artículo (para cobertura y orden). */
export const SUBQ = `LEFT JOIN (SELECT m.articulo_id, sum(CASE WHEN ${CONSUMO} AND m.creado_en >= now() - interval '30 days' THEN m.cantidad ELSE 0 END) AS c30,
    max(m.creado_en) AS ult_mov FROM inventario.movimientos m WHERE m.deleted_at IS NULL GROUP BY m.articulo_id) mv ON mv.articulo_id = a.id`;

/** WHERE de la lista y del Excel (filtroLista del CRM). */
/** Condición de cada vista (pestaña) de la lista. */
export function condVista(v: FiltrosInv['vista']) {
  if (v === 'inactivos') return "coalesce(a.estatus, 'activo') <> 'activo'";
  const act = "coalesce(a.estatus, 'activo') = 'activo'";
  if (v === 'reponer') return `${act} AND ${REG} AND a.stock_minimo > 0 AND a.stock_actual <= a.stock_minimo * :fr`;
  if (v === 'agotados') return `${act} AND ${REG} AND a.stock_actual <= 0`;
  if (v === 'vencer') return `${act} AND a.stock_actual > 0 AND a.fecha_vencimiento IS NOT NULL AND a.fecha_vencimiento <= ${HOY} + :dv::int`;
  if (v === 'sin_registro') return `${act} AND NOT ${REG}`;
  return act;
}
/** Filtros de búsqueda, categoría, área y almacén (sin la vista). */
export function whereBase(f: FiltrosInv, aj: AjustesInv) {
  const w = ['a.deleted_at IS NULL'], p: Record<string, unknown> = { fr: aj.factor, dv: aj.dias_vencer };
  if (f.q) {
    w.push(`(sistema.sin_tildes(a.nombre) LIKE :q OR a.codigo ILIKE :qd OR a.proveedor ILIKE :qd OR a.marca ILIKE :qd OR a.ubicacion ILIKE :qd OR a.codigo_barras = :qx)`);
    p.q = `%${sinTildes(f.q)}%`; p.qd = `%${f.q}%`; p.qx = f.q;
  }
  if (f.categoria) { w.push('lower(a.categoria) = lower(:cat)'); p.cat = f.categoria; }
  if (f.area) { w.push('lower(a.area) = lower(:area)'); p.area = f.area; }
  if (f.almacen) { w.push('EXISTS (SELECT 1 FROM inventario.lotes l WHERE l.articulo_id = a.id AND l.almacen_id = :alm AND l.cantidad > 0)'); p.alm = f.almacen; }
  return { where: w.join(' AND '), p };
}
export function whereLista(f: FiltrosInv, aj: AjustesInv) {
  const b = whereBase(f, aj);
  return { where: `${b.where} AND ${condVista(f.vista)}`, p: b.p };
}
export const ORDEN_SQL: Record<string, string> = {
  nombre: 'a.nombre ASC', codigo: 'a.codigo ASC', stock: `(${REG}) DESC, (a.stock_actual / greatest(a.stock_minimo, 0.01)) ASC, a.nombre`,
  valor: `${VAL} DESC, a.nombre`, movido: 'mv.ult_mov DESC NULLS LAST', recientes: 'a.id DESC',
  cobertura: '(coalesce(mv.c30, 0) > 0) DESC, a.stock_actual / greatest(coalesce(mv.c30, 0) / 30, 0.01) ASC', vence: 'a.fecha_vencimiento ASC NULLS LAST',
};
export const COLS = `a.id::int, a.codigo, a.categoria, a.area, a.nombre, a.descripcion, a.unidad, a.presentacion, a.marca, a.stock_minimo, a.stock_maximo, a.stock_inicial,
  a.entradas_total, a.salidas_total, a.stock_actual, a.ubicacion, a.proveedor, a.costo_unitario, a.ult_entrada::text, a.ult_salida::text, coalesce(a.estatus, 'activo') AS estatus,
  a.notas, a.lote, a.fecha_vencimiento::text AS fecha_vencimiento, a.codigo_barras, coalesce(mv.c30, 0) AS c30, mv.ult_mov`;

/** Artículo listo para el navegador (iv_fila): estado, nivel, sugerido, consumo diario, cobertura y días para vencer. */
export function filaArt(r: Record<string, unknown>, aj: AjustesInv): ArticuloInv {
  const st = { stock_actual: n(r.stock_actual), stock_minimo: n(r.stock_minimo), stock_maximo: nn(r.stock_maximo), entradas_total: n(r.entradas_total), stock_inicial: n(r.stock_inicial) };
  const c30 = n(r.c30), ci = catInfo(s(r.categoria)), fv = r.fecha_vencimiento ? s(r.fecha_vencimiento) : null;
  const hoy = new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10);
  return {
    id: Number(r.id), codigo: s(r.codigo), categoria: s(r.categoria), area: s(r.area), nombre: s(r.nombre), descripcion: s(r.descripcion), unidad: s(r.unidad) || 'unidad',
    presentacion: s(r.presentacion), marca: s(r.marca), ...st, salidas_total: n(r.salidas_total), ubicacion: s(r.ubicacion), proveedor: s(r.proveedor),
    costo_unitario: n(r.costo_unitario), ult_entrada: (r.ult_entrada as string) ?? null, ult_salida: (r.ult_salida as string) ?? null, estatus: s(r.estatus) || 'activo',
    notas: s(r.notas), lote: s(r.lote), fecha_vencimiento: fv, codigo_barras: s(r.codigo_barras),
    valor: Math.round(st.stock_actual * n(r.costo_unitario) * 100) / 100, estado: estadoInv(st, aj.factor), nivel: nivelInv(st), sugerido: sugeridoInv(st),
    consumo_dia: Math.round((c30 / 30) * 100) / 100, cobertura: c30 > 0 ? Math.floor(st.stock_actual / (c30 / 30)) : null,
    dias_vence: fv ? Math.round((Date.parse(fv) - Date.parse(hoy)) / 86_400_000) : null, cat_ico: ci.ico, cat_color: ci.color,
    ult_mov: r.ult_mov ? new Date(r.ult_mov as string).toISOString() : null,
  };
}

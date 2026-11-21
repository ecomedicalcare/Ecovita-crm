import { catInfo, subtipoLabel, type ComprobanteInv, type FiltrosInv, type MovInv, type PaginaMovInv } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { fecha, n, s } from './comun';

/** Bitácora de movimientos (acción `movimientos` del CRM): 20 por página, tipo (entradas, salidas, ajustes), fechas y totales en valor. */
const POR = 20;
const AJU = "(coalesce(m.subtipo, '') IN ('ajuste', 'conteo', 'reverso') OR m.revierte_id IS NOT NULL OR coalesce(m.grupo, '') LIKE 'AJU-%')";
const TRF = "coalesce(m.subtipo, '') = 'transferencia'";
const VM = '(m.cantidad * coalesce(nullif(m.costo_unitario, 0), a.costo_unitario))';

export function whereMovs(f: FiltrosInv) {
  const w = ['m.deleted_at IS NULL'], p: Record<string, unknown> = {};
  if (f.tipo === 'entrada' || f.tipo === 'salida') { w.push(`m.tipo = :tipo AND NOT ${AJU} AND NOT ${TRF}`); p.tipo = f.tipo; }
  if (f.tipo === 'ajuste') w.push(AJU);
  if (f.tipo === 'transferencia') w.push(`${TRF} AND m.tipo = 'salida'`);
  if (f.almacen) { w.push('m.almacen_id = :alm'); p.alm = f.almacen; }
  else w.push(`NOT (${TRF} AND m.tipo = 'entrada')`); // una transferencia se ve una vez (origen → destino)
  if (f.q) { w.push('(a.nombre ILIKE :q OR a.codigo ILIKE :q OR m.grupo ILIKE :q OR m.referencia ILIKE :q OR m.receptor_nombre ILIKE :q OR m.responsable_nombre ILIKE :q)'); p.q = `%${f.q}%`; }
  if (f.area) { w.push('m.area_destino = :area'); p.area = f.area; }
  if (f.categoria) { w.push('lower(a.categoria) = lower(:cat)'); p.cat = f.categoria; }
  if (fecha(f.desde)) { w.push(`m.creado_en >= (:desde::date)::timestamp AT TIME ZONE 'America/Santo_Domingo'`); p.desde = f.desde; }
  if (fecha(f.hasta)) { w.push(`m.creado_en < (:hasta::date + 1)::timestamp AT TIME ZONE 'America/Santo_Domingo'`); p.hasta = f.hasta; }
  return { where: w.join(' AND '), p };
}

export const COLS_MOV = `m.id::int, m.articulo_id::int, m.tipo, m.subtipo, m.cantidad, m.grupo, m.referencia, m.area_destino, m.responsable_nombre, m.receptor_nombre, m.costo_unitario,
  m.stock_resultante, m.revierte_id::int, m.creado_en, m.lote, m.vencimiento::text, ${VM} AS valor, a.codigo, a.nombre, a.unidad, a.categoria,
  EXISTS (SELECT 1 FROM inventario.movimientos r WHERE r.revierte_id = m.id AND r.deleted_at IS NULL) AS revertido,
  (SELECT x.nombre FROM inventario.almacenes x WHERE x.id = m.almacen_id) AS alm, (SELECT x.nombre FROM inventario.almacenes x WHERE x.id = m.almacen_destino_id) AS alm_d`;

export function filaMov(m: Record<string, unknown>): MovInv {
  const ci = catInfo(s(m.categoria)), sub = m.subtipo ? s(m.subtipo) : null;
  return { id: Number(m.id), articulo_id: Number(m.articulo_id), tipo: s(m.tipo) as 'entrada' | 'salida', subtipo: sub, subtipo_l: subtipoLabel(s(m.tipo), sub),
    cantidad: n(m.cantidad), grupo: s(m.grupo), referencia: s(m.referencia), area: s(m.area_destino), responsable: s(m.responsable_nombre), receptor: s(m.receptor_nombre),
    costo: n(m.costo_unitario), saldo: m.stock_resultante != null ? n(m.stock_resultante) : null, revierte_id: m.revierte_id ? Number(m.revierte_id) : null, revertido: !!m.revertido,
    lote: s(m.lote), vencimiento: m.vencimiento ? s(m.vencimiento) : null, valor: Math.round(n(m.valor) * 100) / 100, codigo: s(m.codigo), nombre: s(m.nombre), unidad: s(m.unidad),
    categoria: s(m.categoria), almacen: s(m.alm), almacen_destino: s(m.alm_d), cat_ico: ci.ico, cat_color: ci.color, creado_en: new Date(m.creado_en as string).toISOString() };
}

export async function movimientosInv(f: FiltrosInv, page: number): Promise<PaginaMovInv> {
  const { where, p } = whereMovs(f);
  const t = await uno(`SELECT count(*) AS c, coalesce(sum(${VM}) FILTER (WHERE m.tipo = 'entrada'), 0) AS ve, coalesce(sum(${VM}) FILTER (WHERE m.tipo = 'salida'), 0) AS vs
    FROM inventario.movimientos m JOIN inventario.articulos a ON a.id = m.articulo_id WHERE ${where}`, p);
  const total = n(t?.c), pages = Math.max(1, Math.ceil(total / POR)), pg = Math.min(pages, Math.max(1, page)), off = (pg - 1) * POR;
  const rows = await sel(`SELECT ${COLS_MOV} FROM inventario.movimientos m JOIN inventario.articulos a ON a.id = m.articulo_id WHERE ${where}
    ORDER BY m.creado_en DESC, m.id DESC LIMIT ${POR} OFFSET ${off}`, p);
  return { items: rows.map(filaMov), total, entradas_valor: Math.round(n(t?.ve) * 100) / 100, salidas_valor: Math.round(n(t?.vs) * 100) / 100,
    page: pg, pages, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR) };
}

/** Comprobante completo (para su PDF): cabecera, firmas y líneas. */
export async function comprobanteInv(numero: string): Promise<ComprobanteInv | null> {
  const d = await uno(`SELECT d.numero, d.tipo, d.subtipo, d.referencia, d.proveedor, d.area_destino, d.receptor_nombre, d.responsable_nombre, d.notas, d.firma_responsable,
      d.firma_receptor, d.lineas, d.total_valor, d.creado_en,
      (SELECT x.nombre FROM inventario.almacenes x WHERE x.id = d.almacen_id) AS alm, (SELECT x.nombre FROM inventario.almacenes x WHERE x.id = d.almacen_destino_id) AS alm_d FROM inventario.documentos d WHERE d.numero = :n AND d.deleted_at IS NULL`, { n: numero });
  const lineas = (await sel(`SELECT ${COLS_MOV} FROM inventario.movimientos m JOIN inventario.articulos a ON a.id = m.articulo_id WHERE m.grupo = :n AND m.deleted_at IS NULL ORDER BY m.id`,
    { n: numero })).map(filaMov).filter((l, _i, xs) => !(l.subtipo === 'transferencia' && l.tipo === 'entrada' && xs.some((x) => x.tipo === 'salida')));
  if (!d && !lineas.length) return null;
  const l0 = lineas[0];
  return { numero, tipo: (d ? s(d.tipo) : l0!.tipo) as ComprobanteInv['tipo'], almacen: s(d?.alm ?? l0?.almacen), almacen_destino: s(d?.alm_d ?? l0?.almacen_destino), subtipo: d?.subtipo ? s(d.subtipo) : l0?.subtipo ?? null,
    subtipo_l: subtipoLabel(d ? s(d.tipo) : l0!.tipo, d?.subtipo ? s(d.subtipo) : l0?.subtipo ?? null), referencia: s(d?.referencia ?? l0?.referencia), proveedor: s(d?.proveedor),
    area: s(d?.area_destino ?? l0?.area), receptor: s(d?.receptor_nombre ?? l0?.receptor), responsable: s(d?.responsable_nombre ?? l0?.responsable), notas: s(d?.notas),
    firma_responsable: s(d?.firma_responsable) || null, firma_receptor: s(d?.firma_receptor) || null, total: lineas.reduce((a, l) => a + l.cantidad * l.costo, 0),
    creado_en: d ? new Date(d.creado_en as string).toISOString() : l0!.creado_en, lineas };
}

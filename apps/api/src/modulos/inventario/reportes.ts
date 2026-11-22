import { ESTADOS_INV, catInfo, type FiltrosInv, type TipoRepInv } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { pdfCtx } from '../evaluaciones/pdf';
import { COLS, CONSUMO, HOY, REG, SUBQ, ajustesInv, exigir, fecha, filaArt, log, n, s, whereLista, type Quien } from './comun';
import { COLS_MOV, filaMov, whereMovs } from './movs';
import { existenciaEn } from './almacenes';

/**
 * Reportes del inventario (inventario-pdf.php): los datos van al navegador, que arma el PDF carta con el membrete de Evaluación.
 * La lista de compras y la hoja de conteo son de trabajo diario (permiso de ver); los valorizados piden «exportar» (como el CRM).
 * Todos quedan en la bitácora.
 */
const TIPOS: TipoRepInv[] = ['existencias', 'reposicion', 'movimientos', 'consumo', 'vencimientos', 'conteo'];
export interface FiltrosRep { categoria: string; area: string; ubicacion: string; q: string; desde: string; hasta: string; ciego: boolean; almacen: number }

function rango(f: FiltrosRep) {
  const hoy = new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10);
  let d = fecha(f.desde) ?? `${hoy.slice(0, 8)}01`, h = fecha(f.hasta) ?? hoy;
  if (d > h) [d, h] = [h, d];
  return { d, h };
}
async function articulos(f: FiltrosRep, extra = '', orden = 'a.categoria, a.nombre', todos = false) {
  const aj = await ajustesInv(), w = ['a.deleted_at IS NULL', "coalesce(a.estatus, 'activo') = 'activo'"], p: Record<string, unknown> = { fr: aj.factor, dv: aj.dias_vencer };
  if (f.categoria) { w.push('lower(a.categoria) = lower(:cat)'); p.cat = f.categoria; }
  if (f.area) { w.push('a.area = :area'); p.area = f.area; }
  if (f.ubicacion) { w.push('a.ubicacion = :ubi'); p.ubi = f.ubicacion; }
  if (f.q) { w.push('(a.nombre ILIKE :q OR a.codigo ILIKE :q)'); p.q = `%${f.q}%`; }
  if (extra) w.push(extra);
  const xs = (await sel(`SELECT ${COLS} FROM inventario.articulos a ${SUBQ} WHERE ${w.join(' AND ')} ORDER BY ${orden} LIMIT 3000`, p)).map((r) => filaArt(r, aj));
  if (!f.almacen) return xs;
  // Con almacén: la existencia y el valor son los de ese almacén (existencias: solo lo que hay ahí; conteo: todos).
  const ex = await existenciaEn(f.almacen, xs.map((x) => x.id));
  return xs.map((x) => ({ ...x, stock_actual: ex.get(x.id) ?? 0, valor: Math.round((ex.get(x.id) ?? 0) * x.costo_unitario * 100) / 100 })).filter((x) => todos || x.stock_actual > 0);
}

export async function reporteInv(q: Quien, tipo: string, f: FiltrosRep, p: Peticion) {
  const t = (TIPOS.includes(tipo as TipoRepInv) ? tipo : 'existencias') as TipoRepInv;
  if (t !== 'conteo' && t !== 'reposicion') exigir(q, 'puede_exportar_inventario', 'No tienes permiso para exportar reportes del inventario.');
  const aj = await ajustesInv(), { d, h } = rango(f);
  const almacen = f.almacen ? s((await sel('SELECT nombre FROM inventario.almacenes WHERE id = :id', { id: f.almacen }))[0]?.nombre) : '';
  const base = { tipo: t, centro: (await pdfCtx(q, 0, 0)).centro, filtros: f, almacen, desde: d, hasta: h, generado: new Date().toISOString(), estados: ESTADOS_INV };
  let datos: Record<string, unknown>;
  if (t === 'existencias') datos = { articulos: await articulos(f) };
  else if (t === 'reposicion') datos = { articulos: await articulos(f, `${REG} AND a.stock_minimo > 0 AND a.stock_actual <= a.stock_minimo * :fr`, '(a.stock_actual <= 0) DESC, a.proveedor NULLS LAST, a.nombre') };
  else if (t === 'vencimientos') { // por lote (E1): cada lote con su vencimiento y su almacén
    const w = ['l.cantidad > 0', `l.vencimiento <= ${HOY} + :dv::int`, 'a.deleted_at IS NULL'], pr: Record<string, unknown> = { dv: aj.dias_vencer };
    if (f.almacen) { w.push('l.almacen_id = :alm'); pr.alm = f.almacen; }
    if (f.categoria) { w.push('lower(a.categoria) = lower(:cat)'); pr.cat = f.categoria; }
    if (f.area) { w.push('a.area = :area'); pr.area = f.area; }
    if (f.q) { w.push('(a.nombre ILIKE :q OR a.codigo ILIKE :q)'); pr.q = `%${f.q}%`; }
    datos = { dias: aj.dias_vencer, lotes: (await sel(`SELECT l.id::int, l.articulo_id::int, l.almacen_id::int, x.nombre AS almacen, l.lote, l.vencimiento::text AS v, (l.vencimiento - ${HOY})::int AS d,
        l.cantidad, a.costo_unitario, a.codigo, a.nombre, a.unidad, coalesce(a.presentacion, '') AS presentacion FROM inventario.lotes l JOIN inventario.articulos a ON a.id = l.articulo_id
        JOIN inventario.almacenes x ON x.id = l.almacen_id WHERE ${w.join(' AND ')} ORDER BY l.vencimiento, a.nombre LIMIT 3000`, pr)).map((r) => ({ id: Number(r.id), articulo_id: Number(r.articulo_id),
      almacen_id: Number(r.almacen_id), almacen: s(r.almacen), lote: s(r.lote), vencimiento: s(r.v), dias_vence: Number(r.d), cantidad: n(r.cantidad), costo: n(r.costo_unitario),
      codigo: s(r.codigo), nombre: s(r.nombre), unidad: s(r.unidad), presentacion: s(r.presentacion) })) };
  }
  else if (t === 'conteo') datos = { articulos: await articulos(f, '', 'a.categoria, a.ubicacion, a.nombre', true), ciego: f.ciego };
  else if (t === 'movimientos') {
    const fm: FiltrosInv = { vista: 'movimientos', q: f.q, categoria: f.categoria, area: f.area, almacen: f.almacen, orden: 'nombre', tipo: '', desde: d, hasta: h };
    const { where, p: pr } = whereMovs(fm);
    datos = { movimientos: (await sel(`SELECT ${COLS_MOV} FROM inventario.movimientos m JOIN inventario.articulos a ON a.id = m.articulo_id WHERE ${where}
      ORDER BY m.creado_en, m.id LIMIT 3000`, pr)).map(filaMov) };
  } else {
    const w = [CONSUMO, `m.creado_en >= (:d::date)::timestamp AT TIME ZONE 'America/Santo_Domingo'`, `m.creado_en < (:h::date + 1)::timestamp AT TIME ZONE 'America/Santo_Domingo'`];
    const pr: Record<string, unknown> = { d, h };
    if (f.categoria) { w.push('lower(a.categoria) = lower(:cat)'); pr.cat = f.categoria; }
    if (f.area) { w.push('m.area_destino = :area'); pr.area = f.area; }
    if (f.almacen) { w.push('m.almacen_id = :alm'); pr.alm = f.almacen; }
    const rows = await sel(`SELECT coalesce(nullif(m.area_destino, ''), 'Sin área') AS area, a.codigo, a.nombre, a.unidad, a.categoria, sum(m.cantidad) AS cant,
        sum(m.cantidad * coalesce(nullif(m.costo_unitario, 0), a.costo_unitario)) AS valor, count(*) AS n FROM inventario.movimientos m JOIN inventario.articulos a ON a.id = m.articulo_id
      WHERE ${w.join(' AND ')} GROUP BY 1, a.id ORDER BY 1, 7 DESC`, pr);
    datos = { consumo: rows.map((r) => ({ area: s(r.area), codigo: s(r.codigo), nombre: s(r.nombre), unidad: s(r.unidad), cant: n(r.cant), valor: Math.round(n(r.valor) * 100) / 100,
      n: n(r.n), color: catInfo(s(r.categoria)).color })) };
  }
  await log(q, 'exportar', `Reporte de inventario «${t}» en PDF`, p);
  return { ...base, ...datos };
}
export type ReporteInv = Awaited<ReturnType<typeof reporteInv>>;

const c = (v: unknown) => { const x = v == null ? '' : String(v); return /[;"\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };

/** Filas de la lista con el filtro actual (para CSV y Excel), hasta 5000. */
async function filasExport(f: FiltrosInv) {
  const aj = await ajustesInv(), { where, p } = whereLista({ ...f, vista: f.vista === 'movimientos' ? 'todos' : f.vista }, aj);
  return (await sel(`SELECT ${COLS} FROM inventario.articulos a ${SUBQ} WHERE ${where} ORDER BY a.categoria, a.nombre LIMIT 5000`, p))
    .map((r) => ({ ...filaArt(r, aj), c30: Math.round(Number(r.c30 ?? 0) * 100) / 100 }));
}

export async function csvInv(q: Quien, f: FiltrosInv, p: Peticion): Promise<Response> {
  exigir(q, 'puede_exportar_inventario', 'No tienes permiso para exportar el inventario.');
  const rows = await filasExport(f);
  const cab = ['Código', 'Artículo', 'Categoría', 'Área', 'Presentación', 'Marca', 'Unidad', 'Stock', 'Mínimo', 'Máximo', 'Costo prom. RD$', 'Valor RD$', 'Consumo diario',
    'Cobertura (días)', 'Estado', 'Ubicación', 'Proveedor', 'Lote', 'Vence', 'Código de barras', 'Estatus'];
  const lineas = rows.map((x) => [x.codigo, x.nombre, x.categoria, x.area, x.presentacion, x.marca, x.unidad, x.stock_actual, x.stock_minimo, x.stock_maximo ?? '',
    x.costo_unitario.toFixed(2), x.valor.toFixed(2), x.consumo_dia, x.cobertura ?? '', ESTADOS_INV[x.estado].l, x.ubicacion, x.proveedor, x.lote, x.fecha_vencimiento ?? '',
    x.codigo_barras, x.estatus].map(c).join(';'));
  await log(q, 'exportar_csv', `CSV del inventario (${rows.length} artículo(s))`, p);
  const hoy = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '').replace(/(\d{8})(\d{6})/, '$1_$2');
  return new Response(`﻿${[cab.join(';'), ...lineas].join('\r\n')}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="inventario_${hoy}.csv"`, 'Cache-Control': 'no-store, private' } });
}

export async function excelInv(q: Quien, f: FiltrosInv, p: Peticion) {
  exigir(q, 'puede_exportar_inventario', 'No tienes permiso para exportar el inventario.');
  const filas = await filasExport(f);
  await log(q, 'exportar', `Existencias en Excel: ${filas.length} artículo(s)`, p);
  const usuario = (await uno<{ n: string }>("SELECT coalesce(nullif(nombre, ''), usuario) AS n FROM seguridad.usuarios WHERE id = :id", { id: q.uid }))?.n ?? '';
  const almacen = f.almacen ? s((await uno<{ nombre: string }>('SELECT nombre FROM inventario.almacenes WHERE id = :id', { id: f.almacen }))?.nombre) : '';
  // Datos y logo del centro: hoy de la configuración del CRM (clinic_*); mañana, del módulo Configuraciones
  return { centro: (await pdfCtx(q, 0, 0)).centro, filas, ajustes: await ajustesInv(), usuario, almacen };
}

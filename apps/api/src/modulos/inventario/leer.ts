import { CATEGORIAS_INV, catInfo, subtipoLabel, type FiltrosInv, type KardexInv, type OpcionesInv, type PaginaArtInv, type ResumenInv } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { almacenesInv, existenciaEn, lotesInv } from './almacenes';
import { catalogoProveedores } from './proveedores';
import { COLS, CONSUMO, HOY, ORDEN_SQL, REG, SUBQ, VAL, ajustesInv, err, filaArt, n, puede, s, whereBase, condVista, whereLista, type Quien } from './comun';

/** Lecturas de Inventario (resumen, listar, articulo, kardex, buscar y conteo de inventario-actions.php). */
const POR = 15;

export async function opcionesInv(q: Quien): Promise<OpcionesInv> {
  // LAT-009 (auditoría 27-dic-2026): una lectura ya no escribe. Lo que llegó sin lotes pasa al central en la migración
  // 170, y cada entrada, salida o ajuste siembra su artículo antes de moverlo (mover.ts, registrar.ts).
  const aj = await ajustesInv();
  const cats = await sel<{ c: string }>("SELECT DISTINCT categoria AS c FROM inventario.articulos WHERE deleted_at IS NULL AND coalesce(categoria, '') <> '' ORDER BY 1");
  const dist = async (col: string) => (await sel<{ v: string }>(`SELECT DISTINCT ${col} AS v FROM inventario.articulos WHERE deleted_at IS NULL AND coalesce(${col}, '') <> '' ORDER BY 1 LIMIT 300`)).map((r) => r.v);
  const extra = cats.map((r) => r.c).filter((c) => !CATEGORIAS_INV[c]);
  return {
    perm: { mover: puede(q, 'puede_mover_inventario'), editar: puede(q, 'puede_editar_inventario'), eliminar: puede(q, 'puede_eliminar_inventario'), exportar: puede(q, 'puede_exportar_inventario') },
    ajustes: { dias_vencer: aj.dias_vencer, factor: aj.factor }, areas: [...new Set([...aj.areas, ...(await dist('area'))])], unidades: [...new Set([...aj.unidades, ...(await dist('unidad'))])],
    almacenes: await almacenesInv(), categorias: [...Object.keys(CATEGORIAS_INV), ...extra], proveedores: [...new Set([...(await catalogoProveedores()).map((x) => x.nombre), ...(await dist('proveedor'))])].sort((a, b) => a.localeCompare(b, 'es')),
    proveedores_cat: await catalogoProveedores(), ubicaciones: await dist('ubicacion'),
    usuario: (await uno<{ nombre: string }>("SELECT coalesce(nombre, usuario) AS nombre FROM seguridad.usuarios WHERE id = :id", { id: q.uid }))?.nombre ?? '',
  };
}

/** Pulso: indicadores, serie de 30 días en valor, consumo por área, alertas y categorías. */
export async function resumenInv(): Promise<ResumenInv> {
  const aj = await ajustesInv(), p = { fr: aj.factor, dv: aj.dias_vencer };
  const k = await uno<Record<string, string>>(`SELECT count(*) AS activos, coalesce(sum(${VAL}), 0) AS valor,
      count(*) FILTER (WHERE ${REG} AND a.stock_actual <= 0) AS agotados,
      count(*) FILTER (WHERE a.stock_actual > 0 AND a.stock_minimo > 0 AND a.stock_actual <= a.stock_minimo) AS criticos,
      count(*) FILTER (WHERE a.stock_actual > 0 AND a.stock_minimo > 0 AND a.stock_actual > a.stock_minimo AND a.stock_actual <= a.stock_minimo * :fr) AS bajos,
      count(*) FILTER (WHERE a.stock_actual > 0 AND (a.stock_minimo = 0 OR a.stock_actual > a.stock_minimo * :fr)) AS en_orden,
      count(*) FILTER (WHERE NOT ${REG}) AS sin_registro,
      count(*) FILTER (WHERE a.stock_actual > 0 AND a.fecha_vencimiento < ${HOY}) AS vencidos,
      count(*) FILTER (WHERE a.stock_actual > 0 AND a.fecha_vencimiento BETWEEN ${HOY} AND ${HOY} + :dv::int) AS por_vencer
    FROM inventario.articulos a WHERE a.deleted_at IS NULL AND coalesce(a.estatus, 'activo') = 'activo'`, p);
  const kpi: Record<string, number> = {};
  for (const [c, v] of Object.entries(k ?? {})) kpi[c] = c === 'valor' ? Math.round(n(v) * 100) / 100 : n(v);
  kpi.inactivos = n((await uno("SELECT count(*) AS c FROM inventario.articulos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'activo'"))?.c);
  kpi.reponer = (kpi.agotados ?? 0) + (kpi.criticos ?? 0) + (kpi.bajos ?? 0);
  const VM = '(m.cantidad * coalesce(nullif(m.costo_unitario, 0), a.costo_unitario))';
  const filas = await sel<{ d: string; tipo: string; v: string; n: string }>(`SELECT (m.creado_en AT TIME ZONE 'America/Santo_Domingo')::date::text AS d, m.tipo, sum(${VM}) AS v, count(*) AS n
    FROM inventario.movimientos m JOIN inventario.articulos a ON a.id = m.articulo_id WHERE m.deleted_at IS NULL AND coalesce(m.subtipo, '') <> 'transferencia' AND m.creado_en >= ${HOY} - 29 GROUP BY 1, 2`);
  const serie = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - 4 * 3_600_000 - (29 - i) * 86_400_000).toISOString().slice(0, 10);
    const e = filas.find((f) => f.d === d && f.tipo === 'entrada'), x = filas.find((f) => f.d === d && f.tipo === 'salida');
    return { d, e: Math.round(n(e?.v) * 100) / 100, s: Math.round(n(x?.v) * 100) / 100, ne: n(e?.n), ns: n(x?.n) };
  });
  const areas = (await sel(`SELECT coalesce(nullif(m.area_destino, ''), 'Sin área') AS area, sum(${VM}) AS v, count(*) AS n FROM inventario.movimientos m
    JOIN inventario.articulos a ON a.id = m.articulo_id WHERE ${CONSUMO} AND m.creado_en >= now() - interval '30 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 6`))
    .map((r) => ({ area: s(r.area), v: Math.round(n(r.v) * 100) / 100, n: n(r.n) }));
  const bajos = (await sel(`SELECT ${COLS} FROM inventario.articulos a ${SUBQ} WHERE a.deleted_at IS NULL AND coalesce(a.estatus, 'activo') = 'activo' AND ${REG}
      AND a.stock_minimo > 0 AND a.stock_actual <= a.stock_minimo ORDER BY (a.stock_actual <= 0) DESC, a.stock_actual / a.stock_minimo, a.nombre LIMIT 14`)).map((r) => filaArt(r, aj));
  const vence = (await sel(`SELECT ${COLS} FROM inventario.articulos a ${SUBQ} WHERE a.deleted_at IS NULL AND coalesce(a.estatus, 'activo') = 'activo' AND a.stock_actual > 0
      AND a.fecha_vencimiento <= ${HOY} + :dv::int ORDER BY a.fecha_vencimiento LIMIT 8`, p)).map((r) => filaArt(r, aj));
  const alertas: ResumenInv['alertas'] = [...bajos.map((f) => ({ ...f, tipo: f.estado })), ...vence.map((f) => ({ ...f, tipo: (f.dias_vence ?? 0) < 0 ? 'vencido' as const : 'vence' as const }))];
  const categorias = (await sel(`SELECT a.categoria AS c, count(*) AS n, coalesce(sum(${VAL}), 0) AS v FROM inventario.articulos a WHERE a.deleted_at IS NULL
      AND coalesce(a.estatus, 'activo') = 'activo' GROUP BY 1 ORDER BY 3 DESC, 2 DESC`)).map((r) => ({ c: s(r.c), n: n(r.n), v: Math.round(n(r.v) * 100) / 100, ...catInfo(s(r.c)) }));
  const hoy = await uno(`SELECT count(*) FILTER (WHERE tipo = 'entrada') AS e, count(*) FILTER (WHERE tipo = 'salida') AS s FROM inventario.movimientos WHERE deleted_at IS NULL AND coalesce(subtipo, '') <> 'transferencia' AND creado_en >= ${HOY}`);
  return { ts: new Date().toISOString(), kpi, serie, areas, alertas, categorias, hoy: { e: n(hoy?.e), s: n(hoy?.s) }, ajustes: { dias_vencer: aj.dias_vencer, factor: aj.factor } };
}

export async function listarInv(f: FiltrosInv, page: number): Promise<PaginaArtInv> {
  const aj = await ajustesInv(), { where, p } = whereLista(f, aj);
  const t = await uno(`SELECT count(*) AS c, coalesce(sum(${VAL}), 0) AS v FROM inventario.articulos a WHERE ${where}`, p);
  const total = n(t?.c), pages = Math.max(1, Math.ceil(total / POR)), pg = Math.min(pages, Math.max(1, page)), off = (pg - 1) * POR;
  const rows = await sel(`SELECT ${COLS} FROM inventario.articulos a ${SUBQ} WHERE ${where} ORDER BY ${ORDEN_SQL[f.orden] ?? ORDEN_SQL.nombre}, a.id LIMIT ${POR} OFFSET ${off}`, p);
  return { items: rows.map((r) => filaArt(r, aj)), total, valor: Math.round(n(t?.v) * 100) / 100, page: pg, pages, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR) };
}

/** Conteo de cada vista (para las pestañas). LAT-010: una sola consulta con FILTER en vez de 6 en serie. */
export async function vistasInv(f: FiltrosInv) {
  const aj = await ajustesInv(), { where, p } = whereBase(f, aj);
  const VISTAS = ['todos', 'reponer', 'agotados', 'vencer', 'sin_registro', 'inactivos'] as const;
  const cols = VISTAS.map((v) => `count(*) FILTER (WHERE ${condVista(v)}) AS ${v}`).join(', ');
  const r = await uno(`SELECT ${cols} FROM inventario.articulos a WHERE ${where}`, p);
  return Object.fromEntries(VISTAS.map((v) => [v, n(r?.[v])])) as Record<string, number>;
}

export async function articuloInv(id: number) {
  const aj = await ajustesInv(), r = await uno(`SELECT ${COLS} FROM inventario.articulos a ${SUBQ} WHERE a.id = :id AND a.deleted_at IS NULL`, { id });
  if (!r) throw err('Artículo no encontrado.', 404, 'no_encontrado');
  return filaArt(r, aj);
}

/** Kardex: 150 movimientos con saldo corrido, evolución de 60 días y consumo por área (90 días). */
export async function kardexInv(id: number): Promise<KardexInv> {
  const a = await articuloInv(id);
  const movs = (await sel(`SELECT m.id::int, m.tipo, m.subtipo, m.cantidad, m.motivo, m.referencia, m.grupo, m.area_destino, m.responsable_nombre, m.receptor_nombre,
      m.costo_unitario, m.lote, m.vencimiento::text, m.stock_anterior, (SELECT x.nombre FROM inventario.almacenes x WHERE x.id = m.almacen_id) AS alm,
      (SELECT x.nombre FROM inventario.almacenes x WHERE x.id = m.almacen_destino_id) AS alm_d, m.stock_resultante, m.revierte_id::int, m.notas, m.creado_en,
      EXISTS (SELECT 1 FROM inventario.movimientos r WHERE r.revierte_id = m.id AND r.deleted_at IS NULL) AS revertido
    FROM inventario.movimientos m WHERE m.articulo_id = :id AND m.deleted_at IS NULL ORDER BY m.creado_en DESC, m.id DESC LIMIT 150`, { id }));
  let saldo = a.stock_actual;
  const items = movs.map((m) => {
    const cant = n(m.cantidad), sal = m.stock_resultante != null ? n(m.stock_resultante) : saldo;
    saldo = sal + (m.tipo === 'entrada' ? -cant : cant);
    return { id: Number(m.id), tipo: s(m.tipo) as 'entrada' | 'salida', subtipo: m.subtipo ? s(m.subtipo) : null, subtipo_l: subtipoLabel(s(m.tipo), m.subtipo ? s(m.subtipo) : null), cantidad: cant,
      grupo: s(m.grupo), referencia: s(m.referencia), area: s(m.area_destino), responsable: s(m.responsable_nombre), receptor: s(m.receptor_nombre), costo: n(m.costo_unitario),
      lote: s(m.lote), vencimiento: m.vencimiento ? s(m.vencimiento) : null, saldo: sal, revierte_id: m.revierte_id ? Number(m.revierte_id) : null, revertido: !!m.revertido,
      notas: s(m.notas), almacen: s(m.alm), almacen_destino: s(m.alm_d), creado_en: new Date(m.creado_en as string).toISOString() };
  });
  const porDia = new Map<string, number>();
  for (const m of items) { const d = new Date(Date.parse(m.creado_en) - 4 * 3_600_000).toISOString().slice(0, 10); porDia.set(d, (porDia.get(d) ?? 0) + (m.tipo === 'entrada' ? m.cantidad : -m.cantidad)); }
  const serie: [string, number][] = [];
  let st = a.stock_actual;
  for (let i = 0; i < 60; i++) { const d = new Date(Date.now() - 4 * 3_600_000 - i * 86_400_000).toISOString().slice(0, 10); serie.unshift([d, Math.round(st * 100) / 100]); st -= porDia.get(d) ?? 0; }
  const areas = (await sel(`SELECT coalesce(nullif(m.area_destino, ''), 'Sin área') AS area, sum(m.cantidad) AS c FROM inventario.movimientos m WHERE m.articulo_id = :id AND ${CONSUMO}
      AND m.creado_en >= now() - interval '90 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 5`, { id })).map((r) => ({ area: s(r.area), c: n(r.c) }));
  return { articulo: a, movimientos: items, serie, areas, lotes: await lotesInv(id) };
}

/** Buscar para las líneas de entrada/salida y el escáner: primero el código o código de barras exacto. */
export async function buscarInv(q: string) {
  const t = q.trim().slice(0, 80);
  if (!t) return [];
  const aj = await ajustesInv();
  const rows = await sel(`SELECT ${COLS} FROM inventario.articulos a ${SUBQ} WHERE a.deleted_at IS NULL AND coalesce(a.estatus, 'activo') = 'activo'
      AND (sistema.sin_tildes(a.nombre) LIKE sistema.sin_tildes(:l) OR a.codigo ILIKE :l OR a.codigo_barras = :q OR a.marca ILIKE :l)
    ORDER BY (upper(a.codigo) = upper(:q) OR a.codigo_barras = :q) DESC, (sistema.sin_tildes(a.nombre) LIKE sistema.sin_tildes(:i)) DESC, a.nombre LIMIT 12`, { l: `%${t}%`, q: t, i: `${t}%` });
  return rows.map((r) => filaArt(r, aj));
}

/** Artículos para el conteo físico (hasta 500), filtrados por categoría, área y ubicación. */
export async function conteoInv(f: { categoria?: string; area?: string; ubicacion?: string; almacen?: number }) {
  const aj = await ajustesInv(), w = ['a.deleted_at IS NULL', "coalesce(a.estatus, 'activo') = 'activo'"], p: Record<string, unknown> = {};
  for (const k of ['categoria', 'area', 'ubicacion'] as const) if (f[k]) { w.push(`a.${k} = :${k}`); p[k] = f[k]; }
  const rows = (await sel(`SELECT ${COLS} FROM inventario.articulos a ${SUBQ} WHERE ${w.join(' AND ')} ORDER BY a.categoria, a.ubicacion, a.nombre LIMIT 500`, p)).map((r) => filaArt(r, aj));
  if (!f.almacen) return rows;
  // Lo que el sistema dice que hay EN ESE almacén (la suma de sus lotes): contra eso se cuenta.
  const ex = await existenciaEn(f.almacen, rows.map((x) => x.id));
  return rows.map((x) => ({ ...x, stock_actual: ex.get(x.id) ?? 0, valor: Math.round((ex.get(x.id) ?? 0) * x.costo_unitario * 100) / 100 }));
}

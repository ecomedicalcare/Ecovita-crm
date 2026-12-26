import { redondear2 } from '@ecovita/shared';
import type { Centros, Flujo, Itbis, MesItbis } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { exigir, type Quien } from '../tesoreria/comun';
import { SIN_CIERRE, rango } from './reportes';

/**
 * Reportes contables II (fin-8b2 = reporte_flujo / reporte_itbis / reporte_centros del CRM, mejorados):
 * - Flujo: lo que de verdad entró y salió de cajas y bancos, por mes y por origen del movimiento (cobros, gastos, pagos a
 *   proveedores, transferencias entre cuentas y otros); el saldo inicial se calcula hacia atrás desde el saldo de hoy.
 * - ITBIS (el CRM solo veía el de los gastos): facturado en ventas, adelantado en compras y gastos con NCF válido,
 *   retenido a proveedores y el estimado a pagar en el IT-1 (facturado − adelantado + retenido). Orientativo: lo
 *   confirma el contador con el formulario de la DGII.
 * - Centros de costo: el centro de la línea o, si no tiene, el del asiento.
 */
const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)
const VIVA = `deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado'`;
const SALE = `tipo IN ('gasto', 'retiro', 'cargo')`;
const CAT: Record<string, string> = { cobros: 'Cobros (citas y ventas)', gastos: 'Pagos de gastos', compras: 'Pagos a proveedores', transferencias: 'Transferencias entre cuentas', otros: 'Otros (depósitos, retiros, reposiciones, ajustes)' };
const MOVS = `(SELECT m.fecha, CASE WHEN m.${SALE} THEN -m.monto ELSE m.monto END AS neto, coalesce(m.origen, 'manual') AS origen FROM contabilidad.caja_chica_movimientos m
    JOIN contabilidad.caja_chica p ON p.id = m.caja_chica_id AND p.${VIVA} WHERE m.deleted_at IS NULL
  UNION ALL SELECT m.fecha, CASE WHEN m.${SALE} THEN -m.monto ELSE m.monto END, coalesce(m.origen, 'manual') FROM contabilidad.banco_movimientos m
    JOIN contabilidad.bancos p ON p.id = m.banco_id AND p.${VIVA} WHERE m.deleted_at IS NULL) x`;
const CATEG = `CASE x.origen WHEN 'auto' THEN 'cobros' WHEN 'venta' THEN 'cobros' WHEN 'gasto' THEN 'gastos' WHEN 'compra' THEN 'compras' WHEN 'transferencia' THEN 'transferencias' ELSE 'otros' END`;

export async function flujo(q: Quien, sp: URLSearchParams): Promise<Flujo & { desde: string; hasta: string }> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const [d, h] = rango(sp);
  const hoy = (await uno<{ s: number }>(`SELECT ((SELECT coalesce(sum(saldo_actual), 0) FROM contabilidad.caja_chica WHERE ${VIVA}) + (SELECT coalesce(sum(saldo_actual), 0) FROM contabilidad.bancos WHERE ${VIVA}))::float AS s`))!.s;
  const despues = (await uno<{ s: number }>(`SELECT coalesce(sum(neto), 0)::float AS s FROM ${MOVS} WHERE x.fecha >= :d`, { d }))!.s, inicial = r2(hoy - despues);
  const rows = await sel<{ mes: string; cat: string; entra: number; sale: number }>(`SELECT to_char(x.fecha, 'YYYY-MM') AS mes, ${CATEG} AS cat,
      coalesce(sum(neto) FILTER (WHERE neto > 0), 0)::float AS entra, coalesce(-sum(neto) FILTER (WHERE neto < 0), 0)::float AS sale
    FROM ${MOVS} WHERE x.fecha BETWEEN :d AND :h GROUP BY 1, 2 ORDER BY 1`, { d, h });
  const meses = new Map<string, { mes: string; entradas: number; salidas: number; neto: number; saldo: number }>(), tot = new Map<string, [number, number]>();
  for (const r of rows) {
    const m = meses.get(r.mes) ?? { mes: r.mes, entradas: 0, salidas: 0, neto: 0, saldo: 0 };
    m.entradas += r.entra; m.salidas += r.sale; meses.set(r.mes, m);
    const t = tot.get(r.cat) ?? [0, 0]; tot.set(r.cat, [t[0] + r.entra, t[1] + r.sale]);
  }
  let saldo = inicial;
  const ms = [...meses.values()].map((m) => { const neto = r2(m.entradas - m.salidas); saldo += neto; return { mes: m.mes, entradas: r2(m.entradas), salidas: r2(m.salidas), neto, saldo: r2(saldo) }; });
  const categorias = Object.entries(CAT).map(([clave, nombre]) => { const [e, s] = tot.get(clave) ?? [0, 0]; return { clave, nombre, entradas: r2(e), salidas: r2(s), neto: r2(e - s) }; });
  const ent = r2(categorias.reduce((s, c) => s + c.entradas, 0)), sal = r2(categorias.reduce((s, c) => s + c.salidas, 0));
  return { desde: d, hasta: h, saldo_inicial: inicial, entradas: ent, salidas: sal, saldo_final: r2(inicial + ent - sal), saldo_hoy: r2(hoy), meses: ms, categorias };
}

const NCF_OK = `(ncf ~ '^(B[0-9]{10}|E[0-9]{12})$')`;
/**
 * Las notas de crédito restan, en el mes de la nota. A más de 30 días de su factura ya no rebajan el ITBIS (Código Tributario,
 * art. 338; Reglamento 293-11, arts. 8 y 28): la misma regla de su asiento (ventas/contabNota.ts) y del e-CF.
 */
const SIGNO = `(CASE WHEN d.tipo = 'nota_credito' THEN -1 ELSE 1 END)`, TASA = `coalesce(nullif(d.tasa_cambio, 0), 1)`;
export async function itbis(q: Quien, sp: URLSearchParams): Promise<Itbis & { desde: string; hasta: string }> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const [d, h] = rango(sp);
  const rows = await sel<MesItbis>(`WITH v AS (SELECT to_char(d.fecha, 'YYYY-MM') AS mes, sum(${SIGNO} * d.impuestos * ${TASA}) AS facturado, sum(${SIGNO} * (d.subtotal - d.descuento) * ${TASA}) AS ventas
        FROM ventas.documentos d LEFT JOIN ventas.documentos o ON o.id = d.documento_origen_id
        WHERE d.deleted_at IS NULL AND d.estado NOT IN ('borrador', 'anulada') AND d.fecha BETWEEN :d AND :h
          AND (d.tipo = 'factura' OR (d.tipo = 'nota_credito' AND d.fecha - o.fecha <= 30)) GROUP BY 1),
      c AS (SELECT to_char(fecha, 'YYYY-MM') AS mes, sum(CASE WHEN coalesce(itbis_costo, false) THEN 0 ELSE itbis END) AS adel, sum(servicios + bienes) AS base, sum(coalesce(itbis_retenido, 0)) AS ret FROM compras.facturas
        WHERE deleted_at IS NULL AND estado <> 'anulada' AND fecha BETWEEN :d AND :h GROUP BY 1),
      g AS (SELECT to_char(fecha, 'YYYY-MM') AS mes, sum(itbis_monto) FILTER (WHERE ${NCF_OK}) AS adel, sum(monto) FILTER (WHERE ${NCF_OK}) AS base,
          sum(itbis_monto) FILTER (WHERE NOT ${NCF_OK} OR ncf IS NULL) AS sin FROM contabilidad.gastos
        WHERE ${VIVA} AND coalesce(estado, '') <> 'anulado' AND fecha BETWEEN :d AND :h GROUP BY 1),
      m AS (SELECT mes FROM v UNION SELECT mes FROM c UNION SELECT mes FROM g)
    SELECT m.mes, coalesce(v.facturado, 0)::float AS facturado, coalesce(v.ventas, 0)::float AS ventas, (coalesce(c.adel, 0) + coalesce(g.adel, 0))::float AS adelantado,
      (coalesce(c.base, 0) + coalesce(g.base, 0))::float AS compras, coalesce(g.sin, 0)::float AS sin_ncf, coalesce(c.ret, 0)::float AS retenido, 0::float AS a_pagar
    FROM m LEFT JOIN v ON v.mes = m.mes LEFT JOIN c ON c.mes = m.mes LEFT JOIN g ON g.mes = m.mes ORDER BY m.mes`, { d, h });
  const total = { facturado: 0, ventas: 0, adelantado: 0, compras: 0, sin_ncf: 0, retenido: 0, a_pagar: 0 };
  for (const r of rows) {
    for (const k of ['facturado', 'ventas', 'adelantado', 'compras', 'sin_ncf', 'retenido'] as const) r[k] = r2(r[k]);
    r.a_pagar = r2(Math.max(0, r.facturado - r.adelantado) + r.retenido);
    for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += r[k];
  }
  for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] = r2(total[k]);
  const cta = await cfgNum('cuenta_itbis_compras_id', 0, 0, 1e12);
  const c = cta ? await uno<{ n: string; s: number }>(`SELECT (SELECT coalesce(codigo, '') || ' — ' || nombre FROM contabilidad.cuentas WHERE id = :c) AS n,
      coalesce((SELECT sum(det.debe - det.haber) FROM contabilidad.asientos_detalle det JOIN contabilidad.asientos a ON a.id = det.asiento_id
        WHERE det.cuenta_id = :c AND a.estado = 'confirmado' AND a.deleted_at IS NULL AND det.deleted_at IS NULL AND a.fecha BETWEEN :d AND :h), 0)::float AS s`, { c: cta, d, h }) : null;
  return { desde: d, hasta: h, meses: rows, total, en_cuenta: c ? r2(c.s) : null, cuenta: c?.n ?? '' };
}

export async function centros(q: Quien, sp: URLSearchParams): Promise<Centros & { desde: string; hasta: string }> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const [d, h] = rango(sp);
  const rows = await sel<{ id: number; codigo: string; nombre: string; ingresos: number; costos: number; gastos: number }>(`SELECT coalesce(det.centro_costo_id, a.centro_costo_id, 0)::int AS id,
      coalesce(cc.codigo, '') AS codigo, coalesce(cc.nombre, 'Sin centro de costo') AS nombre,
      coalesce(sum(det.haber - det.debe) FILTER (WHERE cu.tipo = 'ingreso'), 0)::float AS ingresos, coalesce(sum(det.debe - det.haber) FILTER (WHERE cu.tipo = 'costo'), 0)::float AS costos,
      coalesce(sum(det.debe - det.haber) FILTER (WHERE cu.tipo = 'gasto'), 0)::float AS gastos
    FROM contabilidad.asientos_detalle det JOIN contabilidad.asientos a ON a.id = det.asiento_id JOIN contabilidad.cuentas cu ON cu.id = det.cuenta_id
    LEFT JOIN contabilidad.centros_costo cc ON cc.id = coalesce(det.centro_costo_id, a.centro_costo_id)
    WHERE cu.tipo IN ('ingreso', 'costo', 'gasto') AND a.estado = 'confirmado' AND a.deleted_at IS NULL AND det.deleted_at IS NULL AND a.fecha BETWEEN :d AND :h ${SIN_CIERRE}
    GROUP BY 1, 2, 3 ORDER BY 4 DESC`, { d, h });
  return { desde: d, hasta: h, centros: rows.map((r) => { const i = r2(r.ingresos), c = r2(r.costos), g = r2(r.gastos), res = r2(i - c - g);
    return { ...r, ingresos: i, costos: c, gastos: g, resultado: res, margen: i > 0 ? Math.round((res / i) * 1000) / 10 : null }; }) };
}

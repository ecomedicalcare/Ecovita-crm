import type { FilaAnt, FilaCom, KpiRep, RangoInfo, Tramos } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { claveSql, kpi } from './rango';

/**
 * rep-2 · Compras, por proveedor y antigüedad (Reportes comerciales). Compras = facturas de proveedores vigentes
 * (`compras.facturas`, no anuladas) por su fecha: subtotal (bienes + servicios), ITBIS, retenciones (ITBIS e ISR),
 * total, pagado y por pagar. Antigüedad: lo que falta cobrar de cada factura de venta y pagar de cada compra, por días
 * vencidos al día de hoy (corriente, 1–30, 31–60, 61–90, +90); sin vencimiento cuenta desde la fecha.
 */
const C = `f.deleted_at IS NULL AND coalesce(f.estado, '') NOT IN ('anulada', 'borrador') AND f.fecha BETWEEN :d::date AND :h::date`;
const SUB = `(coalesce(f.bienes, 0) + coalesce(f.servicios, 0))`, RET = `(coalesce(f.itbis_retenido, 0) + coalesce(f.isr_retenido, 0))`;
const PEND = `(coalesce(f.a_pagar, f.total) - coalesce(f.pagado, 0))`;
const r2 = (v: number) => Math.round(v * 100) / 100;

interface Tot { facturas: number; neto: number; itbis: number; ret: number; total: number; saldo: number }
const totales = async (d: string, h: string) => (await uno<Tot>(`SELECT count(*)::int AS facturas, coalesce(sum(${SUB}), 0)::float AS neto, coalesce(sum(f.itbis), 0)::float AS itbis,
    coalesce(sum(${RET}), 0)::float AS ret, coalesce(sum(f.total), 0)::float AS total, coalesce(sum(${PEND}), 0)::float AS saldo FROM compras.facturas f WHERE ${C}`, { d, h }))!;

export async function compras(R: RangoInfo) {
  const [a, b] = [await totales(R.desde, R.hasta_calc), await totales(R.prev_desde, R.prev_hasta)];
  const kpis: Record<string, KpiRep | undefined> = { facturas: kpi(a.facturas, b.facturas), neto: kpi(a.neto, b.neto, null, 'money', true), itbis: kpi(a.itbis, b.itbis, null, 'money'),
    retenciones: kpi(a.ret, b.ret, null, 'money'), total: kpi(a.total, b.total, null, 'money', true), saldo: kpi(a.saldo, b.saldo, null, 'money', true) };
  const filas = await sel<{ k: string; n: number; neto: number; itbis: number; total: number; otro: number }>(`SELECT ${claveSql('f.fecha::timestamp AT TIME ZONE \'America/Santo_Domingo\'', R.agrupar)} AS k,
      count(*)::int AS n, sum(${SUB})::float AS neto, sum(f.itbis)::float AS itbis, sum(f.total)::float AS total, sum(coalesce(f.pagado, 0))::float AS otro
    FROM compras.facturas f WHERE ${C} GROUP BY 1 ORDER BY 1`, { d: R.desde, h: R.hasta_calc });
  return { kpis, serie: filas.map((f) => ({ k: f.k, a: r2(f.total), b: r2(f.otro) })),
    filas: filas.map<FilaCom>((f) => ({ k: f.k, id: null, n: f.n, neto: r2(f.neto), itbis: r2(f.itbis), total: r2(f.total), otro: r2(f.otro), saldo: r2(f.total - f.otro) })) };
}

export async function proveedores(R: RangoInfo): Promise<FilaCom[]> {
  const f = await sel<FilaCom>(`SELECT coalesce(c.nombre, nullif(trim(f.proveedor), ''), 'Sin proveedor') AS k, f.proveedor_id::int AS id, count(*)::int AS n,
      sum(${SUB})::float AS neto, sum(f.itbis)::float AS itbis, sum(f.total)::float AS total, sum(coalesce(f.pagado, 0))::float AS otro, sum(${PEND})::float AS saldo
    FROM compras.facturas f LEFT JOIN finanzas.contactos c ON c.id = f.proveedor_id WHERE ${C} GROUP BY 1, 2 ORDER BY total DESC LIMIT 200`, { d: R.desde, h: R.hasta_calc });
  return f.map((x) => ({ ...x, neto: r2(x.neto), itbis: r2(x.itbis ?? 0), total: r2(x.total), otro: r2(x.otro ?? 0), saldo: r2(x.saldo ?? 0) }));
}

/** Tramos por días vencidos (al día de hoy en Santo Domingo). */
const TRAMOS = (saldo: string, vence: string) => {
  const dias = `((now() AT TIME ZONE 'America/Santo_Domingo')::date - ${vence})`;
  return `coalesce(sum(${saldo}) FILTER (WHERE ${dias} <= 0), 0)::float AS corriente, coalesce(sum(${saldo}) FILTER (WHERE ${dias} BETWEEN 1 AND 30), 0)::float AS d30,
    coalesce(sum(${saldo}) FILTER (WHERE ${dias} BETWEEN 31 AND 60), 0)::float AS d60, coalesce(sum(${saldo}) FILTER (WHERE ${dias} BETWEEN 61 AND 90), 0)::float AS d90,
    coalesce(sum(${saldo}) FILTER (WHERE ${dias} > 90), 0)::float AS mas90, coalesce(sum(${saldo}), 0)::float AS total, count(*)::int AS docs`;
};
const sumar = (fs: FilaAnt[]): Tramos => fs.reduce<Tramos>((a, f) => ({ corriente: r2(a.corriente + f.corriente), d30: r2(a.d30 + f.d30), d60: r2(a.d60 + f.d60),
  d90: r2(a.d90 + f.d90), mas90: r2(a.mas90 + f.mas90), total: r2(a.total + f.total) }), { corriente: 0, d30: 0, d60: 0, d90: 0, mas90: 0, total: 0 });

export async function antiguedadCxc() {
  const s = `((d.total - d.acreditado - d.pagado) * coalesce(nullif(d.tasa_cambio, 0), 1))`;
  const filas = await sel<FilaAnt>(`SELECT coalesce(c.nombre, nullif(trim(d.cliente_nombre), ''), 'Consumidor final') AS k, d.contacto_id::int AS id, ${TRAMOS(s, 'coalesce(d.vence, d.fecha)')}
    FROM ventas.documentos d LEFT JOIN finanzas.contactos c ON c.id = d.contacto_id
    WHERE d.deleted_at IS NULL AND d.tipo = 'factura' AND d.estado IN ('emitida', 'parcial') AND (d.total - d.acreditado - d.pagado) > 0.004
    GROUP BY 1, 2 ORDER BY total DESC LIMIT 300`, {});
  return { filas, total: sumar(filas) };
}
export async function antiguedadCxp() {
  const filas = await sel<FilaAnt>(`SELECT coalesce(c.nombre, nullif(trim(f.proveedor), ''), 'Sin proveedor') AS k, f.proveedor_id::int AS id, ${TRAMOS(PEND, 'coalesce(f.vence, f.fecha)')}
    FROM compras.facturas f LEFT JOIN finanzas.contactos c ON c.id = f.proveedor_id
    WHERE f.deleted_at IS NULL AND coalesce(f.estado, '') NOT IN ('anulada', 'borrador') AND ${PEND} > 0.004 GROUP BY 1, 2 ORDER BY total DESC LIMIT 300`, {});
  return { filas, total: sumar(filas) };
}

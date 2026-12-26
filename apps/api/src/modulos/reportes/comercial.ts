import type { FilaCom, KpiRep, RangoInfo } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { claveSql, kpi } from './rango';

/**
 * rep-2 · Ventas, por cliente y productos y servicios (Reportes comerciales de Kontab), de los documentos de Ventas:
 * facturas emitidas (no borradores ni anuladas) y notas de crédito, que **restan**. Por fecha del documento; en pesos con
 * la tasa de cada documento. Costo = cantidad × costo promedio del artículo (productos del inventario); en los estudios el
 * costo de insumos y honorarios llega con rep-4 (margen por estudio). La ganancia es neto − costo, sin ITBIS.
 */
const T = `coalesce(nullif(d.tasa_cambio, 0), 1)`;
const S = `(CASE WHEN d.tipo = 'nota_credito' THEN -1 ELSE 1 END)`;
export const DOCS = `d.deleted_at IS NULL AND d.tipo IN ('factura', 'nota_credito') AND d.estado NOT IN ('borrador', 'anulada') AND d.fecha BETWEEN :d::date AND :h::date`;
const COSTO = `(SELECT coalesce(sum(l.cantidad * coalesce(i.costo_promedio, 0)), 0) FROM ventas.lineas l JOIN finanzas.items i ON i.id = l.item_id
  WHERE l.documento_id = d.id AND i.tipo_item = 'producto')`;
const r2 = (v: number) => Math.round(v * 100) / 100;

interface Tot { facturas: number; neto: number; total: number; itbis: number; notas: number; saldo: number; costo: number }
export async function totales(d: string, h: string): Promise<Tot> {
  return (await uno<Tot>(`SELECT count(*) FILTER (WHERE d.tipo = 'factura')::int AS facturas, coalesce(sum(${S} * (d.subtotal - d.descuento) * ${T}), 0)::float AS neto,
      coalesce(sum(${S} * d.total * ${T}), 0)::float AS total, coalesce(sum(${S} * d.impuestos * ${T}), 0)::float AS itbis,
      coalesce(sum(d.total * ${T}) FILTER (WHERE d.tipo = 'nota_credito'), 0)::float AS notas,
      coalesce(sum((d.total - d.acreditado - d.pagado) * ${T}) FILTER (WHERE d.tipo = 'factura'), 0)::float AS saldo,
      coalesce(sum(${S} * ${COSTO} * ${T}), 0)::float AS costo
    FROM ventas.documentos d WHERE ${DOCS}`, { d, h }))!;
}

export async function ventas(R: RangoInfo) {
  const [a, b] = [await totales(R.desde, R.hasta_calc), await totales(R.prev_desde, R.prev_hasta)];
  const gan = (x: Tot) => r2(x.neto - x.costo), mar = (x: Tot) => (x.neto ? Math.round(((x.neto - x.costo) / x.neto) * 1000) / 10 : 0);
  const kpis: Record<string, KpiRep | undefined> = {
    facturas: kpi(a.facturas, b.facturas), neto: kpi(a.neto, b.neto, null, 'money'), total: kpi(a.total, b.total, null, 'money'),
    saldo: kpi(a.saldo, b.saldo, null, 'money', true), costo: kpi(a.costo, b.costo, null, 'money', true), ganancia: kpi(gan(a), gan(b), null, 'money'),
    margen: kpi(mar(a), mar(b), null, 'pct'), itbis: kpi(a.itbis, b.itbis, null, 'money'),
  };
  const filas = await sel<{ k: string; n: number; total: number; neto: number; itbis: number; otro: number; costo: number }>(`SELECT ${claveSql('d.fecha::timestamp AT TIME ZONE \'America/Santo_Domingo\'', R.agrupar)} AS k,
      count(*) FILTER (WHERE d.tipo = 'factura')::int AS n, sum(${S} * d.total * ${T})::float AS total, sum(${S} * (d.subtotal - d.descuento) * ${T})::float AS neto,
      sum(${S} * d.impuestos * ${T})::float AS itbis, coalesce(sum(d.total * ${T}) FILTER (WHERE d.tipo = 'nota_credito'), 0)::float AS otro, sum(${S} * ${COSTO} * ${T})::float AS costo
    FROM ventas.documentos d WHERE ${DOCS} GROUP BY 1 ORDER BY 1`, { d: R.desde, h: R.hasta_calc });
  return { kpis, serie: filas.map((f) => ({ k: f.k, a: r2(f.total + f.otro), b: r2(f.otro) })),
    filas: filas.map<FilaCom>((f) => ({ k: f.k, id: null, n: f.n, neto: r2(f.neto), total: r2(f.total), itbis: r2(f.itbis), otro: r2(f.otro), costo: r2(f.costo), ganancia: r2(f.neto - f.costo) })) };
}

export async function clientes(R: RangoInfo): Promise<FilaCom[]> {
  const f = await sel<FilaCom & { costo: number }>(`SELECT coalesce(c.nombre, nullif(trim(d.cliente_nombre), ''), 'Consumidor final') AS k, d.contacto_id::int AS id,
      count(*) FILTER (WHERE d.tipo = 'factura')::int AS n, sum(${S} * (d.subtotal - d.descuento) * ${T})::float AS neto, sum(${S} * d.total * ${T})::float AS total,
      coalesce(sum(d.pagado * ${T}) FILTER (WHERE d.tipo = 'factura'), 0)::float AS otro,
      coalesce(sum((d.total - d.acreditado - d.pagado) * ${T}) FILTER (WHERE d.tipo = 'factura'), 0)::float AS saldo, sum(${S} * ${COSTO} * ${T})::float AS costo
    FROM ventas.documentos d LEFT JOIN finanzas.contactos c ON c.id = d.contacto_id WHERE ${DOCS} GROUP BY 1, 2 ORDER BY total DESC LIMIT 200`, { d: R.desde, h: R.hasta_calc });
  return f.map((x) => ({ ...x, neto: r2(x.neto), total: r2(x.total), otro: r2(x.otro ?? 0), saldo: r2(x.saldo ?? 0), costo: r2(x.costo), ganancia: r2(x.neto - x.costo),
    margen: x.neto ? Math.round(((x.neto - x.costo) / x.neto) * 1000) / 10 : null }));
}

export async function productos(R: RangoInfo): Promise<FilaCom[]> {
  const f = await sel<{ k: string; id: number | null; tipo: string | null; n: number; neto: number; total: number; costo: number | null }>(`SELECT
      coalesce(i.nombre, nullif(trim(l.descripcion), ''), 'Sin descripción') AS k, l.item_id::int AS id, i.tipo_item AS tipo,
      sum(${S} * l.cantidad)::float AS n, sum(${S} * (l.subtotal - l.descuento) * ${T})::float AS neto, sum(${S} * l.total * ${T})::float AS total,
      CASE WHEN i.tipo_item = 'producto' THEN sum(${S} * l.cantidad * coalesce(i.costo_promedio, 0) * ${T}) END::float AS costo
    FROM ventas.lineas l JOIN ventas.documentos d ON d.id = l.documento_id LEFT JOIN finanzas.items i ON i.id = l.item_id
    WHERE ${DOCS} GROUP BY 1, 2, 3, i.tipo_item ORDER BY neto DESC LIMIT 300`, { d: R.desde, h: R.hasta_calc });
  return f.map((x) => ({ k: x.k, id: x.id, n: r2(x.n), neto: r2(x.neto), total: r2(x.total), costo: x.costo === null ? null : r2(x.costo),
    ganancia: x.costo === null ? null : r2(x.neto - x.costo), margen: x.costo === null || !x.neto ? null : Math.round(((x.neto - x.costo) / x.neto) * 1000) / 10,
    detalle: x.tipo === 'producto' ? 'Producto' : x.tipo === 'servicio' ? 'Servicio' : '' }));
}

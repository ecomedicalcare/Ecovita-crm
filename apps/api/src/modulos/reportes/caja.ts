import { redondear2 as r2, type ProduccionRep } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgNum } from '../acceso/config';

/**
 * rep-4 · Caja: cierres de turno del período (por la fecha en que se abrieron), con lo esperado, lo contado, la diferencia
 * y si pasó la tolerancia de Configuraciones › Caja; quién aprobó y cuántos reconteos. Quien no supervisa caja solo ve los
 * suyos (como Ventas › Caja). Más lo cobrado en otra moneda y las devoluciones (notas de crédito) del período.
 */
const TZ = `'America/Santo_Domingo'`;

export async function turnos(d: string, h: string, uid: number | null): Promise<ProduccionRep['turnos']> {
  const tol = await cfgNum('caja_diferencia_tolerada', 100, 0, 1e6);
  const filas = await sel<Omit<ProduccionRep['turnos'][number], 'fuera'>>(`SELECT s.id::int AS id, s.numero, coalesce(nullif(u.nombre, ''), u.usuario, '') AS cajero,
      coalesce(cc.nombre, 'Sin caja física') AS caja, to_char(s.abierta_en AT TIME ZONE ${TZ}, 'YYYY-MM-DD HH24:MI') AS abierta,
      to_char(s.cerrada_en AT TIME ZONE ${TZ}, 'YYYY-MM-DD HH24:MI') AS cerrada, s.estado, s.fondo::float AS fondo, s.esperado_efectivo::float AS esperado,
      s.contado_efectivo::float AS contado, s.diferencia::float AS diferencia, coalesce(s.reconteos, 0)::int AS reconteos,
      coalesce((SELECT coalesce(nullif(a.nombre, ''), a.usuario) FROM seguridad.usuarios a WHERE a.id = s.aprobada_por), '') AS aprobada_por
    FROM ventas.caja_sesiones s LEFT JOIN seguridad.usuarios u ON u.id = s.usuario_id LEFT JOIN contabilidad.caja_chica cc ON cc.id = s.caja_chica_id
    WHERE (s.abierta_en AT TIME ZONE ${TZ})::date BETWEEN :d::date AND :h::date AND (:uid::bigint IS NULL OR s.usuario_id = :uid)
    ORDER BY s.abierta_en DESC LIMIT 1000`, { d, h, uid });
  return filas.map((f) => ({ ...f, fuera: f.diferencia !== null && Math.abs(f.diferencia) > tol }));
}

/** Cobros en otra moneda (por la moneda de su factura) y devoluciones (notas de crédito emitidas) del período. */
export async function extranjeroYDevoluciones(d: string, h: string) {
  const extranjero = await sel<ProduccionRep['extranjero'][number]>(`SELECT doc.moneda, count(*)::int AS n, sum(c.monto)::float AS total,
      sum(c.monto * coalesce(nullif(doc.tasa_cambio, 0), 1))::float AS pesos
    FROM ventas.cobros c JOIN ventas.documentos doc ON doc.id = c.documento_id
    WHERE c.anulado_en IS NULL AND doc.moneda <> 'DOP' AND (c.fecha AT TIME ZONE ${TZ})::date BETWEEN :d::date AND :h::date GROUP BY doc.moneda ORDER BY 4 DESC`, { d, h });
  const dev = await uno<{ n: number; total: number }>(`SELECT count(*)::int AS n, coalesce(sum(total * coalesce(nullif(tasa_cambio, 0), 1)), 0)::float AS total
    FROM ventas.documentos WHERE tipo = 'nota_credito' AND estado <> 'anulada' AND deleted_at IS NULL AND fecha BETWEEN :d::date AND :h::date`, { d, h });
  return { extranjero: extranjero.map((x) => ({ ...x, total: r2(x.total), pesos: r2(x.pesos) })), devoluciones: { n: dev?.n ?? 0, total: r2(dev?.total ?? 0) } };
}

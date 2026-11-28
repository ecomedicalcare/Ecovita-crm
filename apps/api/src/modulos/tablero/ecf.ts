import type { EcfDash, RangoInfo } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { ajustesEcf } from '../fiscal/ecf/estado';

/**
 * Facturación electrónica en el panel (Carlos, 28-nov: «un contenedor muy importante»): cómo van los e-CF ante la DGII
 * en el ambiente actual (pruebas, certificación o producción). Lo del período (aceptados, rechazados, monto) cuenta por
 * la fecha en que se generó el e-CF; la cola, lo que espera respuesta y lo que no se ha enviado son en vivo.
 * - Aceptados: aceptado y aceptado condicional (este aparte también).
 * - Esperando a la DGII: ya enviado, sin respuesta (en_proceso).
 * - En cola: por enviar o con error de envío que se reintenta (pendiente, error).
 * - Sin enviar: factura o nota de crédito con e-NCF (serie E) emitida que todavía no tiene su e-CF generado.
 */
export async function bloqueEcf(R: RangoInfo): Promise<EcfDash> {
  const a = await ajustesEcf();
  const p = { d: R.desde, h: R.hasta_calc, amb: a.ambiente };
  const EN = `(e.creado_en AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d::date AND :h::date`;
  const f = await uno<Record<string, number | null>>(`SELECT
      count(*) FILTER (WHERE e.estado IN ('aceptado', 'aceptado_condicional') AND ${EN})::int AS aceptados,
      count(*) FILTER (WHERE e.estado = 'aceptado_condicional' AND ${EN})::int AS condicionales,
      coalesce(sum(e.monto_total) FILTER (WHERE e.estado IN ('aceptado', 'aceptado_condicional') AND ${EN}), 0)::float AS monto,
      count(*) FILTER (WHERE e.estado = 'rechazado' AND ${EN})::int AS rechazados,
      count(*) FILTER (WHERE e.estado = 'rechazado')::int AS rechazados_total,
      count(*) FILTER (WHERE e.estado = 'en_proceso')::int AS esperando,
      count(*) FILTER (WHERE e.estado IN ('pendiente', 'error'))::int AS cola,
      count(*) FILTER (WHERE e.estado = 'error')::int AS con_error,
      count(*) FILTER (WHERE e.estado IN ('pendiente', 'en_proceso', 'error') AND e.creado_en < now() - interval '24 hours')::int AS atrasados,
      (SELECT count(*)::int FROM ventas.documentos d WHERE d.deleted_at IS NULL AND d.estado NOT IN ('borrador', 'anulada')
        AND d.tipo IN ('factura', 'nota_credito') AND upper(left(coalesce(d.ncf, ''), 1)) = 'E'
        AND NOT EXISTS (SELECT 1 FROM finanzas.ecf_envios x WHERE x.documento_id = d.id)) AS sin_enviar,
      (SELECT count(*)::int FROM finanzas.ncf_anulados n WHERE n.deleted_at IS NULL AND n.anecf_estado IN ('pendiente', 'error')) AS anecf
    FROM finanzas.ecf_envios e WHERE e.ambiente = :amb`, p);
  const n = (k: string) => Number(f?.[k] ?? 0);
  return {
    modo: a.modo, ambiente: a.ambiente,
    aceptados: n('aceptados'), condicionales: n('condicionales'), monto_aceptado: Math.round(n('monto') * 100) / 100,
    rechazados: n('rechazados'), rechazados_total: n('rechazados_total'), esperando: n('esperando'), cola: n('cola'), con_error: n('con_error'),
    atrasados: n('atrasados'), sin_enviar: n('sin_enviar'), anecf: n('anecf'),
  };
}

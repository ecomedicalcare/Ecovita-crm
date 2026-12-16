import type { EstudioCobrado } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { CTE_DINERO } from '../agenda/dinero';

/**
 * Las partes cobradas de cada estudio en un período (hon-1b y hon-2b), para el simulador y la producción:
 * - paciente: los cobros del período (la misma fuente que el recibo de cierre, CTE_DINERO), repartidos por línea de factura
 *   o estudio de la cita, sin ITBIS;
 * - ARS (A3): lo que la ARS pagó del reclamo (cobrado menos glosa) el día que pagó el lote, repartido por la cobertura de
 *   cada estudio. Si el médico le factura él mismo a esa ARS, sale excluida.
 * Cada parte lleva su estudio (`clave`: cita y servicio) y el costo de los insumos de su receta (H5).
 * Con `med` = 0 trae las de todos los médicos.
 */
const TZ = `'America/Santo_Domingo'`;
const DIA = (col: string) => `(${col} AT TIME ZONE ${TZ})::date BETWEEN :d::date AND :h::date`;
const CLAVE = (cita: string, item: string) => `'c' || ${cita} || '-i' || coalesce(${item}, 0)`;

const SQL = `WITH ${CTE_DINERO},
  l2 AS (
    SELECT l.id AS pid, l.documento_id AS doc, d.cita_id AS cita, coalesce(l.medico_id, ci.medico_id) AS med, l.item_id, coalesce(nullif(l.descripcion, ''), 'Sin descripción') AS est,
      l.cantidad, coalesce(l.total / nullif(sum(l.total) OVER (PARTITION BY l.documento_id), 0), 1.0 / count(*) OVER (PARTITION BY l.documento_id)) AS w,
      coalesce((l.total - l.impuesto) / nullif(l.total, 0), 1) AS neto
    FROM ventas.lineas l JOIN ventas.documentos d ON d.id = l.documento_id LEFT JOIN agenda.citas ci ON ci.id = d.cita_id
    WHERE l.documento_id IN (SELECT doc FROM mv WHERE doc IS NOT NULL)
  ),
  e2 AS (
    SELECT ce.id AS pid, ce.cita_id AS cita, coalesce(ce.medico_id, ci.medico_id) AS med, ce.item_id, coalesce(nullif(ce.estudio, ''), ci.estudio, 'Sin estudio') AS est,
      coalesce(ce.costo / nullif(sum(ce.costo) OVER (PARTITION BY ce.cita_id), 0), 1.0 / count(*) OVER (PARTITION BY ce.cita_id)) AS w
    FROM agenda.cita_estudios ce JOIN agenda.citas ci ON ci.id = ce.cita_id WHERE ce.deleted_at IS NULL AND ce.cita_id IN (SELECT cita FROM mv WHERE cita IS NOT NULL)
    UNION ALL SELECT 0, ci.id, ci.medico_id, ci.item_id, coalesce(nullif(ci.estudio, ''), 'Sin estudio'), 1.0 FROM agenda.citas ci
    WHERE ci.id IN (SELECT cita FROM mv WHERE cita IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM agenda.cita_estudios ce WHERE ce.cita_id = ci.id AND ce.deleted_at IS NULL)
  ),
  ap AS (
    SELECT r.id AS rid, r.ars_id, a.nombre AS ars, r.cita_id, (r.monto - r.glosa) AS neto,
      (SELECT min(c.fecha) FROM ventas.cobros c WHERE c.documento_id = lo.documento_id AND c.anulado_en IS NULL) AS pagado_en
    FROM finanzas.ars_reclamos r JOIN finanzas.ars_lotes lo ON lo.id = r.lote_id JOIN finanzas.ars a ON a.id = r.ars_id
    WHERE r.estado IN ('pagado', 'glosado') AND r.monto > r.glosa AND lo.estado = 'pagado'
  ),
  ae AS (
    SELECT ce.id AS pid, ce.cita_id AS cita, coalesce(ce.medico_id, ci.medico_id) AS med, ce.item_id, coalesce(nullif(ce.estudio, ''), ci.estudio, 'Sin estudio') AS est,
      coalesce(ce.cobertura / nullif(sum(ce.cobertura) OVER (PARTITION BY ce.cita_id), 0), ce.costo / nullif(sum(ce.costo) OVER (PARTITION BY ce.cita_id), 0),
        1.0 / count(*) OVER (PARTITION BY ce.cita_id)) AS w
    FROM agenda.cita_estudios ce JOIN agenda.citas ci ON ci.id = ce.cita_id WHERE ce.deleted_at IS NULL AND ce.cita_id IN (SELECT cita_id FROM ap)
    UNION ALL SELECT 0, ci.id, ci.medico_id, ci.item_id, coalesce(nullif(ci.estudio, ''), 'Sin estudio'), 1.0 FROM agenda.citas ci
    WHERE ci.id IN (SELECT cita_id FROM ap) AND NOT EXISTS (SELECT 1 FROM agenda.cita_estudios ce WHERE ce.cita_id = ci.id AND ce.deleted_at IS NULL)
  ),
  partes AS (
    SELECT mv.id || '-l' || l2.pid AS id, mv.en, l2.med, l2.item_id, l2.est, l2.cantidad, mv.m * l2.w * l2.neto AS base,
      CASE WHEN l2.cita IS NULL THEN 'l' || l2.pid ELSE ${CLAVE('l2.cita', 'l2.item_id')} END AS clave, NULL::bigint AS ars_id, NULL::text AS ars
    FROM mv JOIN l2 ON l2.doc = mv.doc
    UNION ALL SELECT mv.id || '-e' || e2.pid, mv.en, e2.med, e2.item_id, e2.est, 1, mv.m * e2.w, ${CLAVE('e2.cita', 'e2.item_id')}, NULL, NULL
    FROM mv JOIN e2 ON e2.cita = mv.cita
    UNION ALL SELECT 'a' || ap.rid || '-' || ae.pid, ap.pagado_en, ae.med, ae.item_id, ae.est, 1, ap.neto * ae.w, ${CLAVE('ae.cita', 'ae.item_id')}, ap.ars_id, ap.ars
    FROM ap JOIN ae ON ae.cita = ap.cita_id WHERE ap.pagado_en IS NOT NULL AND ${DIA('ap.pagado_en')}
  ),
  receta AS (
    SELECT ie.item_id, sum(ie.cantidad * coalesce(ar.costo_unitario, 0)) AS costo FROM inventario.insumos_estudio ie
    JOIN inventario.articulos ar ON ar.id = ie.articulo_id WHERE ie.deleted_at IS NULL GROUP BY ie.item_id
  )
  SELECT p.id, p.med::int AS medico_id, to_char(p.en AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS fecha, p.est AS servicio, p.item_id::int, it.categoria_id::int,
    p.cantidad::float8 AS cantidad, round(p.base::numeric, 2)::float8 AS base, p.clave, round(coalesce(rc.costo, 0) * p.cantidad, 2)::float8 AS insumos,
    p.ars_id::int, p.ars
  FROM partes p LEFT JOIN finanzas.items it ON it.id = p.item_id LEFT JOIN receta rc ON rc.item_id = p.item_id
  WHERE p.med IS NOT NULL AND (:med = 0 OR p.med = :med) AND round(p.base::numeric, 2) <> 0 ORDER BY p.en, p.id LIMIT 20000`;

export type Parte = EstudioCobrado & { medico_id: number };

export async function partesCobradas(desde: string, hasta: string, med = 0): Promise<Parte[]> {
  const [filas, propias] = await Promise.all([
    sel<Omit<Parte, 'origen' | 'excluida'> & { ars_id: number | null }>(SQL, { d: desde, h: hasta, med }),
    sel<{ medico_id: number; ars_id: number }>(`SELECT medico_id::int, ars_id::int FROM clinico.medico_ars WHERE deleted_at IS NULL AND factura = 'medico'`),
  ]);
  const suya = new Set(propias.map((x) => `${x.medico_id}-${x.ars_id}`));
  return filas.map(({ ars_id, ...f }) => ({
    ...f, origen: ars_id ? 'ars' : 'paciente',
    excluida: ars_id && suya.has(`${f.medico_id}-${ars_id}`) ? `Le factura él mismo a ${f.ars}: no se le liquida` : null,
  }));
}

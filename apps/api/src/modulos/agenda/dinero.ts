import type { MetodoCobro } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { metodoDe } from '../ventas/desdeCita';
/**
 * ag-2d · Una sola fuente para el dinero de un período (H2), la usan el recibo de cierre de la Agenda, la producción por
 * médico y la comparación con el período anterior (decisión de Carlos del 27-nov: el recibo completo pasa al mismo total).
 * - Cada fila es un movimiento (H3): el cobro de Ventas o del POS el día que entró y su anulación (en negativo) el día que
 *   se anuló; lo cobrado en la Agenda sin factura cobrada en Ventas (y su anulación); y los cobros de la Agenda de antes de
 *   ag-2b, que no tienen registro en `cita_pagos`.
 * - `lin` y `est` dicen cuánto de cada cobro es de cada médico y estudio (H4): las líneas de la factura o los estudios de la
 *   cita, según su monto.
 * Los `id` son únicos entre las cinco fuentes (id × 10 + fuente) para poder elegir cobros en el recibo.
 * Parámetros: `:d` y `:h` (fechas, zona de Santo Domingo).
 */
const TZ = `'America/Santo_Domingo'`;
const EN = (col: string) => `(${col} AT TIME ZONE ${TZ})::date BETWEEN :d::date AND :h::date`;
// La cita no tiene una factura vigente con un cobro vigente: si la tiene, ese dinero ya cuenta en Ventas (D2)
const SIN_VENTA = (cita: string) => `NOT EXISTS (SELECT 1 FROM ventas.documentos vd JOIN ventas.cobros vc ON vc.documento_id = vd.id AND vc.anulado_en IS NULL
  WHERE vd.cita_id = ${cita} AND vd.tipo = 'factura' AND vd.estado <> 'anulada' AND vd.deleted_at IS NULL)`;
// ag-2e / H7: lo cobrado en otra moneda cuenta en pesos con la tasa de su factura
const TASA = `coalesce((SELECT nullif(d0.tasa_cambio, 0) FROM ventas.documentos d0 WHERE d0.id = c.documento_id), 1)`;
const BANCO = (tipo: string, id: string) => `CASE WHEN ${tipo} = 'banco' THEN ${id} END`;

export const CTE_DINERO = `mv AS (
    SELECT c.id * 10 + 1 AS id, c.documento_id AS doc, NULL::bigint AS cita, c.monto * ${TASA} AS m, c.fecha AS en, c.metodo, NULL::text AS tp, NULL::bigint AS banco FROM ventas.cobros c WHERE ${EN('c.fecha')}
    UNION ALL SELECT c.id * 10 + 2, c.documento_id, NULL, -c.monto * ${TASA}, c.anulado_en, c.metodo, NULL, NULL FROM ventas.cobros c WHERE c.anulado_en IS NOT NULL AND ${EN('c.anulado_en')}
    UNION ALL SELECT p.id * 10 + 3, NULL, p.cita_id, p.monto, p.creado_en, p.metodo, tp.nombre, ${BANCO('p.cuenta_destino_tipo', 'p.banco_destino_id')}
      FROM agenda.cita_pagos p LEFT JOIN contabilidad.tipos_pago tp ON tp.id = p.metodo_pago_id WHERE p.deleted_at IS NULL AND ${EN('p.creado_en')} AND ${SIN_VENTA('p.cita_id')}
    UNION ALL SELECT p.id * 10 + 4, NULL, p.cita_id, -p.monto, p.anulado_en, p.metodo, tp.nombre, ${BANCO('p.cuenta_destino_tipo', 'p.banco_destino_id')}
      FROM agenda.cita_pagos p LEFT JOIN contabilidad.tipos_pago tp ON tp.id = p.metodo_pago_id WHERE p.deleted_at IS NULL AND p.anulado_en IS NOT NULL AND ${EN('p.anulado_en')} AND ${SIN_VENTA('p.cita_id')}
    UNION ALL SELECT ci.id * 10 + 5, NULL, ci.id, coalesce(ci.monto_pagado, ci.costo_final, 0), ci.pagado_at, NULL, tp.nombre, ${BANCO('ci.cuenta_destino_tipo', 'ci.banco_destino_id')}
      FROM agenda.citas ci LEFT JOIN contabilidad.tipos_pago tp ON tp.id = ci.metodo_pago_id WHERE ci.deleted_at IS NULL AND ci.estado <> 'cancelada'
      AND ci.pagado_at IS NOT NULL AND ${EN('ci.pagado_at')} AND NOT EXISTS (SELECT 1 FROM agenda.cita_pagos p WHERE p.cita_id = ci.id) AND ${SIN_VENTA('ci.id')}
  ),
  lin AS (
    SELECT l.documento_id AS doc, coalesce(l.medico_id, ci.medico_id) AS med, coalesce(nullif(l.descripcion, ''), 'Sin descripción') AS est,
      coalesce(l.total / nullif(sum(l.total) OVER (PARTITION BY l.documento_id), 0), 1.0 / count(*) OVER (PARTITION BY l.documento_id)) AS w
    FROM ventas.lineas l JOIN ventas.documentos d ON d.id = l.documento_id LEFT JOIN agenda.citas ci ON ci.id = d.cita_id
    WHERE l.documento_id IN (SELECT doc FROM mv WHERE doc IS NOT NULL)
  ),
  est AS (
    SELECT ce.cita_id AS cita, coalesce(ce.medico_id, ci.medico_id) AS med, coalesce(nullif(ce.estudio, ''), ci.estudio, 'Sin estudio') AS est,
      coalesce(ce.costo / nullif(sum(ce.costo) OVER (PARTITION BY ce.cita_id), 0), 1.0 / count(*) OVER (PARTITION BY ce.cita_id)) AS w
    FROM agenda.cita_estudios ce JOIN agenda.citas ci ON ci.id = ce.cita_id WHERE ce.deleted_at IS NULL AND ce.cita_id IN (SELECT cita FROM mv WHERE cita IS NOT NULL)
    UNION ALL SELECT ci.id, ci.medico_id, coalesce(nullif(ci.estudio, ''), 'Sin estudio'), 1.0 FROM agenda.citas ci
    WHERE ci.id IN (SELECT cita FROM mv WHERE cita IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM agenda.cita_estudios ce WHERE ce.cita_id = ci.id AND ce.deleted_at IS NULL)
  )`;

/** La parte del movimiento `mv` que es del médico `:med` (1 sin filtro). */
export const PARTE_MEDICO = (conMedico: boolean) => (conMedico
  ? `coalesce((SELECT sum(lin.w) FROM lin WHERE lin.doc = mv.doc AND lin.med = :med), 0) + coalesce((SELECT sum(est.w) FROM est WHERE est.cita = mv.cita AND est.med = :med), 0)`
  : '1');

export interface MovDinero { id: number; monto: number; ff: string; metodo: MetodoCobro; banco_id: number | null; nombre_banco: string | null; cta4: string | null; nombre: string; paciente_id: number | null }
/** Los movimientos de dinero del período, con el método del catálogo único (H14) y, con médico, solo su parte (H4). */
export async function movimientos(d: string, h: string, medico = 0, metodo: MetodoCobro | '' = ''): Promise<MovDinero[]> {
  const filas = await sel<Omit<MovDinero, 'metodo'> & { metodo: string | null; tp: string | null }>(`WITH ${CTE_DINERO}
    SELECT * FROM (SELECT mv.id::bigint AS id, (mv.m * (${PARTE_MEDICO(medico > 0)}))::float8 AS monto, to_char(mv.en AT TIME ZONE ${TZ}, 'YYYY-MM-DD HH24:MI:SS') AS ff, mv.metodo, mv.tp,
        mv.banco::int AS banco_id, bk.nombre_banco, right(bk.numero_cuenta, 4) AS cta4, coalesce(nullif(trim(d.cliente_nombre), ''), nullif(trim(ci.nombre), ''),
        nullif(trim(coalesce(ci.paciente_nombre, '') || ' ' || coalesce(ci.paciente_apellido, '')), ''), 'Sin nombre') AS nombre,
        coalesce(d.paciente_atendido_id, d.paciente_id, ci.paciente_id)::int AS paciente_id
      FROM mv LEFT JOIN ventas.documentos d ON d.id = mv.doc LEFT JOIN agenda.citas ci ON ci.id = mv.cita LEFT JOIN contabilidad.bancos bk ON bk.id = mv.banco) x
    WHERE round(x.monto::numeric, 2) <> 0 ORDER BY ff, id`, { d, h, med: medico });
  return filas.map(({ tp, ...r }) => ({ ...r, id: Number(r.id), metodo: (r.metodo as MetodoCobro | null) ?? (tp ? metodoDe(tp) : 'otro') }))
    .filter((r) => !metodo || r.metodo === metodo);
}

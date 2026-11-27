import { redondear2 as r2, type ProduccionMedicos } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { esFecha, exigir, hoyRd, nombreMedico, puede, type Quien } from './comun';
import { periodo } from './cierre';

/**
 * ag-2d · §4.4 Producción por médico y estudio (decisiones de Carlos del 27-nov: manda Ventas; los montos por médico
 * piden «Ver facturas»). Una sola fuente para el dinero del período (H2): los cobros de Ventas y del POS y los cobros de
 * la Agenda sin factura cobrada en Ventas, contados por movimiento (H3): el cobro el día que entró y su anulación el día
 * que se anuló, sin cambiar días pasados. Cada cobro se reparte entre las líneas de su factura (o los estudios de su
 * cita) según su monto (H4: con el filtro de médico ya no se le da la cita entera a cada médico). Lo que no tiene médico
 * va en «Sin médico». La suma de todas las filas es el total cobrado del período.
 */
const TZ = `'America/Santo_Domingo'`;
const EN = (col: string) => `(${col} AT TIME ZONE ${TZ})::date BETWEEN :d::date AND :h::date`;
// La cita no tiene una factura vigente con un cobro vigente: si la tiene, ese dinero ya cuenta en Ventas (D2)
const SIN_VENTA = (cita: string) => `NOT EXISTS (SELECT 1 FROM ventas.documentos vd JOIN ventas.cobros vc ON vc.documento_id = vd.id AND vc.anulado_en IS NULL
  WHERE vd.cita_id = ${cita} AND vd.tipo = 'factura' AND vd.estado <> 'anulada' AND vd.deleted_at IS NULL)`;

const SQL = `WITH mv AS (
    SELECT c.documento_id AS doc, NULL::bigint AS cita, c.monto AS m FROM ventas.cobros c WHERE ${EN('c.fecha')}
    UNION ALL SELECT c.documento_id, NULL, -c.monto FROM ventas.cobros c WHERE c.anulado_en IS NOT NULL AND ${EN('c.anulado_en')}
    UNION ALL SELECT NULL, p.cita_id, p.monto FROM agenda.cita_pagos p WHERE p.deleted_at IS NULL AND ${EN('p.creado_en')} AND ${SIN_VENTA('p.cita_id')}
    UNION ALL SELECT NULL, p.cita_id, -p.monto FROM agenda.cita_pagos p WHERE p.deleted_at IS NULL AND p.anulado_en IS NOT NULL AND ${EN('p.anulado_en')} AND ${SIN_VENTA('p.cita_id')}
    -- cobros de la Agenda de antes de ag-2b (sin registro en cita_pagos)
    UNION ALL SELECT NULL, ci.id, coalesce(ci.monto_pagado, ci.costo_final, 0) FROM agenda.citas ci WHERE ci.deleted_at IS NULL AND ci.estado <> 'cancelada'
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
  ),
  partes AS (
    SELECT lin.med, lin.est, mv.m * lin.w AS m, mv.m > 0 AS cobro FROM mv JOIN lin ON lin.doc = mv.doc
    UNION ALL SELECT est.med, est.est, mv.m * est.w, mv.m > 0 FROM mv JOIN est ON est.cita = mv.cita
  )
  SELECT p.med::int AS med, m.nombre, m.apellido, m.sexo, p.est, sum(p.m)::float AS total, count(*) FILTER (WHERE p.cobro)::int AS n
  FROM partes p LEFT JOIN clinico.medicos m ON m.id = p.med GROUP BY 1, 2, 3, 4, 5`;

export async function produccion(q: Quien, g: URLSearchParams): Promise<ProduccionMedicos> {
  exigir(puede(q, 'puede_ver_citas') && puede(q, 'puede_ver_facturas')); // decisión 5: los montos por médico piden «Ver facturas»
  const p = (['dia', 'semana', 'mes', 'anio', 'rango'].includes(g.get('p') ?? '') ? g.get('p') : 'dia') as Parameters<typeof periodo>[0];
  const f = esFecha(g.get('f')) ? g.get('f')! : hoyRd();
  const [d, h] = periodo(p, f, g.get('desde') ?? undefined, g.get('hasta') ?? undefined);
  const filas = await sel<{ med: number | null; nombre: string | null; apellido: string | null; sexo: string | null; est: string; total: number; n: number }>(SQL, { d, h });
  const meds = new Map<string, ProduccionMedicos['medicos'][number]>();
  let total = 0;
  for (const x of filas) {
    total += x.total;
    const k = String(x.med ?? 0), m = meds.get(k) ?? { id: x.med, nombre: (x.med && nombreMedico(x)) || 'Sin médico', total: 0, n: 0, estudios: [] };
    m.total += x.total; m.n += x.n; m.estudios.push({ nombre: x.est, n: x.n, total: r2(x.total) }); meds.set(k, m);
  }
  const medicos = [...meds.values()].map((m) => ({ ...m, total: r2(m.total), estudios: m.estudios.filter((e) => e.total !== 0).sort((a, b) => b.total - a.total) }))
    .filter((m) => m.estudios.length).sort((a, b) => (a.id === null ? 1 : b.id === null ? -1 : b.total - a.total));
  return { desde: d, hasta: h, total: r2(total), medicos };
}

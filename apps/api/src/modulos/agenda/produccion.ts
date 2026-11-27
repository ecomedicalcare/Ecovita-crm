import { redondear2 as r2, type ProduccionMedicos } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { esFecha, exigir, hoyRd, nombreMedico, puede, type Quien } from './comun';
import { periodo } from './cierre';
import { CTE_DINERO } from './dinero';

/**
 * ag-2d · §4.4 Producción por médico y estudio (decisiones de Carlos del 27-nov: manda Ventas; los montos por médico
 * piden «Ver facturas»). Una sola fuente para el dinero del período (H2): los cobros de Ventas y del POS y los cobros de
 * la Agenda sin factura cobrada en Ventas, contados por movimiento (H3): el cobro el día que entró y su anulación el día
 * que se anuló, sin cambiar días pasados. Cada cobro se reparte entre las líneas de su factura (o los estudios de su
 * cita) según su monto (H4: con el filtro de médico ya no se le da la cita entera a cada médico). Lo que no tiene médico
 * va en «Sin médico». La suma de todas las filas es el total cobrado del período.
 */
const SQL = `WITH ${CTE_DINERO},
  partes AS (
    SELECT lin.med, lin.est, mv.m * lin.w AS m, mv.m > 0 AS cobro FROM mv JOIN lin ON lin.doc = mv.doc
    UNION ALL SELECT est.med, est.est, mv.m * est.w, mv.m > 0 FROM mv JOIN est ON est.cita = mv.cita
  )
  SELECT p.med::int AS med, m.nombre, m.apellido, m.sexo, p.est, sum(p.m)::float AS total, count(*) FILTER (WHERE p.cobro)::int AS n
  FROM partes p LEFT JOIN clinico.medicos m ON m.id = p.med GROUP BY 1, 2, 3, 4, 5`;

export type ParteProd = { med: number | null; nombre: string | null; apellido: string | null; sexo: string | null; est: string; total: number; n: number };
/** Lo cobrado del período repartido por médico y estudio (una sola fuente; la usan este bloque y Reportes). */
export const partesProduccion = (d: string, h: string) => sel<ParteProd>(SQL, { d, h });

export async function produccion(q: Quien, g: URLSearchParams): Promise<ProduccionMedicos> {
  exigir(puede(q, 'puede_ver_citas') && puede(q, 'puede_ver_facturas')); // decisión 5: los montos por médico piden «Ver facturas»
  const p = (['dia', 'semana', 'mes', 'anio', 'rango'].includes(g.get('p') ?? '') ? g.get('p') : 'dia') as Parameters<typeof periodo>[0];
  const f = esFecha(g.get('f')) ? g.get('f')! : hoyRd();
  const [d, h] = periodo(p, f, g.get('desde') ?? undefined, g.get('hasta') ?? undefined);
  const filas = await partesProduccion(d, h);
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

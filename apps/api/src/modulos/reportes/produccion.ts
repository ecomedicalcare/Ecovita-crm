import { redondear2 as r2, type ProduccionRep } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { CTE_DINERO, movimientos } from '../agenda/dinero';
import { nombreMedico } from '../agenda/comun';
import { partesProduccion } from '../agenda/produccion';
import { llaveItem, type HonorariosPeriodo } from './honorarios';

/**
 * rep-4 · Producción médica (docs/plan-reportes.md). Todo sale de `agenda/dinero.ts`, la misma fuente del recibo de cierre
 * y de la producción de la Agenda: el total del reporte es el mismo total cobrado del período.
 */
export async function porMedico(d: string, h: string, hon: HonorariosPeriodo | null = null): Promise<ProduccionRep['medicos']> {
  const filas = await partesProduccion(d, h), total = filas.reduce((a, x) => a + x.total, 0);
  const meds = new Map<string, ProduccionRep['medicos'][number]>();
  for (const x of filas) {
    const k = String(x.med ?? 0), m = meds.get(k) ?? { id: x.med, nombre: (x.med && nombreMedico(x)) || 'Sin médico', n: 0, total: 0, pct: 0, estudios: [] };
    m.total += x.total; m.n += x.n; m.estudios.push({ nombre: x.est, n: x.n, total: r2(x.total) }); meds.set(k, m);
  }
  // hon-4c: honorario y lo que le queda a la clínica (cobrado − insumos − honorario), solo para quien ve los honorarios
  const conHon = (m: ProduccionRep['medicos'][number]) => {
    if (!hon) return {};
    const x = m.id ? hon.porMedico.get(m.id) : undefined;
    return { honorario: x?.h ?? 0, estimado: !!x?.estimado, clinica: r2(m.total - (x?.insumos ?? 0) - (x?.h ?? 0)) };
  };
  return [...meds.values()].map((m) => ({ ...m, total: r2(m.total), pct: total ? r2((m.total / total) * 100) : 0,
    estudios: m.estudios.filter((e) => e.total !== 0).sort((a, b) => b.total - a.total) })).map((m) => ({ ...m, ...conHon(m) }))
    .filter((m) => m.estudios.length).sort((a, b) => (a.id === null ? 1 : b.id === null ? -1 : b.total - a.total));
}

/**
 * Margen por estudio: lo cobrado de cada estudio (el mismo reparto por línea o estudio de la cita) menos el costo de sus
 * insumos según la receta de Inventario (cantidad × costo promedio de hoy, por cada vez cobrado) y, desde hon-4c, menos
 * los honorarios médicos (liquidados o estimados). Sin `hon` (no ve los honorarios), el margen es antes de honorarios.
 */
export async function margenPorEstudio(d: string, h: string, hon: HonorariosPeriodo | null = null): Promise<ProduccionRep['margen']> {
  const filas = await sel<{ item: number | null; est: string; n: number; cobrado: number; receta: number | null }>(`WITH ${CTE_DINERO},
    li AS (SELECT l.documento_id AS doc, l.item_id AS item, coalesce(l.total / nullif(sum(l.total) OVER (PARTITION BY l.documento_id), 0), 1.0 / count(*) OVER (PARTITION BY l.documento_id)) AS w,
        coalesce(nullif(l.descripcion, ''), 'Sin descripción') AS est
      FROM ventas.lineas l WHERE l.documento_id IN (SELECT doc FROM mv WHERE doc IS NOT NULL)),
    es AS (SELECT ce.cita_id AS cita, ce.item_id AS item, coalesce(ce.costo / nullif(sum(ce.costo) OVER (PARTITION BY ce.cita_id), 0), 1.0 / count(*) OVER (PARTITION BY ce.cita_id)) AS w,
        coalesce(nullif(ce.estudio, ''), 'Sin estudio') AS est
      FROM agenda.cita_estudios ce WHERE ce.deleted_at IS NULL AND ce.cita_id IN (SELECT cita FROM mv WHERE cita IS NOT NULL)
      UNION ALL SELECT ci.id, ci.item_id, 1.0, coalesce(nullif(ci.estudio, ''), 'Sin estudio') FROM agenda.citas ci
      WHERE ci.id IN (SELECT cita FROM mv WHERE cita IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM agenda.cita_estudios ce WHERE ce.cita_id = ci.id AND ce.deleted_at IS NULL)),
    p AS (SELECT li.item, li.est, mv.m * li.w AS m, mv.m > 0 AS cobro FROM mv JOIN li ON li.doc = mv.doc
      UNION ALL SELECT es.item, es.est, mv.m * es.w, mv.m > 0 FROM mv JOIN es ON es.cita = mv.cita),
    receta AS (SELECT x.item_id, sum(x.cantidad * coalesce(a.costo_unitario, 0)) AS c FROM inventario.insumos_estudio x
      JOIN inventario.articulos a ON a.id = x.articulo_id AND a.deleted_at IS NULL WHERE x.deleted_at IS NULL GROUP BY x.item_id)
    SELECT p.item::int AS item, coalesce(i.nombre, min(p.est)) AS est, count(*) FILTER (WHERE p.cobro)::int AS n, sum(p.m)::float AS cobrado, max(r.c)::float AS receta
    FROM p LEFT JOIN finanzas.items i ON i.id = p.item LEFT JOIN receta r ON r.item_id = p.item
    GROUP BY p.item, i.nombre, CASE WHEN p.item IS NULL THEN p.est END`, { d, h });
  return filas.filter((f) => Math.abs(f.cobrado) >= 0.005).map((f) => {
    const x = hon?.porItem.get(llaveItem(f.item, f.est)), honorarios = hon ? x?.h ?? 0 : null;
    const insumos = r2((f.receta ?? 0) * f.n), margen = r2(f.cobrado - insumos - (honorarios ?? 0));
    return { item_id: f.item, nombre: f.est, n: f.n, cobrado: r2(f.cobrado), insumos, con_receta: f.receta !== null, honorarios, honorarios_estimado: !!x?.estimado, margen,
      margen_pct: f.cobrado > 0 ? r2((margen / f.cobrado) * 100) : null };
  }).sort((a, b) => b.cobrado - a.cobrado);
}

const NOMBRE_METODO: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia', cheque: 'Cheque', seguro: 'Seguro', otro: 'Otro' };
/** Cobros por método: los mismos movimientos del recibo de cierre (cobros y anulaciones), agrupados. */
export async function porMetodo(d: string, h: string): Promise<ProduccionRep['metodos']> {
  const movs = await movimientos(d, h), total = movs.reduce((a, m) => a + m.monto, 0), g = new Map<string, { n: number; total: number }>();
  for (const m of movs) { const x = g.get(m.metodo) ?? { n: 0, total: 0 }; x.total += m.monto; if (m.monto > 0) x.n++; g.set(m.metodo, x); }
  return [...g.entries()].map(([k, x]) => ({ metodo: NOMBRE_METODO[k] ?? k, n: x.n, total: r2(x.total), pct: total ? r2((x.total / total) * 100) : 0 })).sort((a, b) => b.total - a.total);
}

import { METODOS_COBRO, type DatosRep, type FinanzasRep, type Hallazgo, type Monto, type RangoInfo } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { porCobrar } from '../agenda/cierreAuto';
import { movimientos } from '../agenda/dinero';
import { partesProduccion } from '../agenda/produccion';
import { claveSql, kpi, serieDe } from './rango';

/**
 * Bloque Finanzas (reportes-datos.php › FINANZAS), con «Contabilidad».
 * **Corregido** (no se replica el error del CRM): el CRM llamaba «ingresos» al costo de las citas confirmadas o completadas,
 * aunque no se hubieran cobrado, y no veía lo facturado en Ventas ni el POS. Aquí:
 * - **Ingresos** = lo cobrado de verdad (Agenda, Ventas y POS, por movimiento): la misma fuente que el recibo de cierre y
 *   la producción por médico (`agenda/dinero.ts`). Las anulaciones restan el día que se anularon.
 * - **Gastos** = Contabilidad › Gastos vigentes (no anulados).
 * - **Ingresos por servicio** = la producción por estudio; **métodos** = el catálogo único de cobro.
 * - **Por cobrar** = citas completadas sin cobrar (no suman a los ingresos).
 */
const r2 = (v: number) => Math.round(v * 100) / 100;
const GASTO = `g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') = 'activo' AND coalesce(g.estado, '') <> 'anulado'`;

export async function bloqueFinanzas(R: RangoInfo, keys: string[], kpis: DatosRep['kpis'], hallazgos: Hallazgo[]): Promise<FinanzasRep> {
  const [mov, movP] = [await movimientos(R.desde, R.hasta_calc), await movimientos(R.prev_desde, R.prev_hasta)];
  const suma = (xs: { monto: number }[]) => r2(xs.reduce((a, x) => a + x.monto, 0));
  const ing = suma(mov), ingP = suma(movP);
  const serieIng = serieDe(Object.values(mov.reduce<Record<string, { k: string; t: number }>>((a, m) => {
    const k = clave(m.ff.slice(0, 10), R.agrupar); (a[k] ??= { k, t: 0 }).t += m.monto; return a; }, {})), keys);
  const cobros = (xs: { monto: number }[]) => xs.filter((x) => x.monto > 0);
  const ticket = (xs: { monto: number }[]) => (cobros(xs).length ? r2(suma(cobros(xs)) / cobros(xs).length) : 0);

  const gas = async (d: string, h: string) => (await uno<{ t: number }>(`SELECT coalesce(sum(g.total), 0)::float AS t FROM contabilidad.gastos g
    WHERE ${GASTO} AND g.fecha BETWEEN :d::date AND :h::date`, { d, h }))?.t ?? 0;
  const [g, gP] = [await gas(R.desde, R.hasta_calc), await gas(R.prev_desde, R.prev_hasta)];
  const serieGas = serieDe(await sel(`SELECT ${claveSql('g.fecha::timestamp AT TIME ZONE \'America/Santo_Domingo\'', R.agrupar)} AS k, sum(g.total)::float AS t
    FROM contabilidad.gastos g WHERE ${GASTO} AND g.fecha BETWEEN :d::date AND :h::date GROUP BY 1`, { d: R.desde, h: R.hasta_calc }), keys);
  const neto = serieIng.map((v, i) => r2(v - serieGas[i]!));
  kpis.ingresos = kpi(ing, ingP, serieIng, 'money');
  kpis.ticket = kpi(ticket(mov), ticket(movP), null, 'money');
  kpis.gastos = kpi(g, gP, serieGas, 'money', true);
  kpis.utilidad = kpi(r2(ing - g), r2(ingP - gP), neto, 'money');

  const porConcepto = await sel<Monto>(`SELECT coalesce(cn.nombre, 'Sin concepto') AS k, sum(g.total)::float AS t, count(*)::int AS n
    FROM contabilidad.gastos g LEFT JOIN contabilidad.conceptos cn ON cn.id = g.concepto_id
    WHERE ${GASTO} AND g.fecha BETWEEN :d::date AND :h::date GROUP BY 1 ORDER BY t DESC LIMIT 10`, { d: R.desde, h: R.hasta_calc });
  const metodos = Object.values(mov.reduce<Record<string, Monto>>((a, m) => {
    const k = METODOS_COBRO.find(([c]) => c === m.metodo)?.[1] ?? 'Otro'; const x = (a[k] ??= { k, t: 0, n: 0 }); x.t = r2(x.t + m.monto); x.n += m.monto > 0 ? 1 : 0; return a;
  }, {})).filter((m) => m.t !== 0).sort((a, b) => b.t - a.t);
  const porEst = new Map<string, Monto>();
  for (const p of await partesProduccion(R.desde, R.hasta_calc)) { const x = porEst.get(p.est) ?? { k: p.est, t: 0, n: 0 }; x.t = r2(x.t + p.total); x.n += p.n; porEst.set(p.est, x); }
  const servicios = [...porEst.values()].filter((x) => x.t !== 0).sort((a, b) => b.t - a.t).slice(0, 8);
  // Descuentos dados: los de las facturas emitidas y los de las citas cobradas en la Agenda sin factura
  const desc = (await uno<{ t: number }>(`SELECT (coalesce((SELECT sum(l.descuento) FROM ventas.lineas l JOIN ventas.documentos d ON d.id = l.documento_id
      WHERE d.tipo = 'factura' AND d.estado NOT IN ('borrador', 'anulada') AND d.deleted_at IS NULL
        AND (d.emitida_en AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d::date AND :h::date), 0)
    + coalesce((SELECT sum(greatest(ci.costo_original - ci.costo_final, 0)) FROM agenda.citas ci WHERE ci.deleted_at IS NULL AND ci.pagado_at IS NOT NULL
        AND (ci.pagado_at AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d::date AND :h::date
        AND NOT EXISTS (SELECT 1 FROM ventas.documentos v WHERE v.cita_id = ci.id AND v.tipo = 'factura' AND v.estado <> 'anulada' AND v.deleted_at IS NULL)), 0))::float AS t`,
  { d: R.desde, h: R.hasta_calc }))?.t ?? 0;
  const pc = await porCobrar(R.desde, R.hasta_calc, 0);

  if (pc.n > 0) hallazgos.push({ icono: 'hand-coins', tono: 'amber', txt: `${pc.n} cita(s) completada(s) sin cobrar: RD$ ${pc.total.toLocaleString('en-US', { minimumFractionDigits: 2 })} por cobrar.` });
  if (porConcepto[0]) hallazgos.push({ icono: 'receipt', tono: 'rose', txt: `El gasto más alto del período es «${porConcepto[0].k}»: RD$ ${porConcepto[0].t.toLocaleString('en-US', { minimumFractionDigits: 2 })}.` });
  return { serie: { ingresos: serieIng, gastos: serieGas, neto }, margen: ing ? Math.round(((ing - g) / ing) * 1000) / 10 : null,
    por_concepto: porConcepto.map((x) => ({ ...x, t: r2(x.t) })), metodos, servicios, descuentos: r2(desc), sin_cobro: { n: pc.n, t: pc.total } };
}

/** Clave de la serie para una fecha (día, lunes de la semana o primero del mes). */
function clave(f: string, agr: RangoInfo['agrupar']) {
  if (agr === 'mes') return `${f.slice(0, 8)}01`;
  if (agr === 'dia') return f;
  const d = new Date(`${f}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10);
}

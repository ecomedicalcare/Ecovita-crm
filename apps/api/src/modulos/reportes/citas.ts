import type { CitasRep, DatosRep, Estados, Hallazgo, RangoInfo } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { claveSql, diaSql, kpi, serieDe } from './rango';

/**
 * Bloque Citas (reportes-datos.php › CITAS, igual cálculo): estados del período y del anterior, serie por estado,
 * asistencia y cancelación, pacientes únicos, mapa de calor día × hora, día de la semana, estudios más pedidos, origen,
 * anticipación (fecha de registro → cita), próximas 7 días y hallazgos. Sin datos personales.
 * Corregido: «no asistió» se cuenta aparte (el CRM lo sumaba en «otros»); la zona horaria va explícita.
 */
export const PID = (a = '') => `coalesce(${a}paciente_id::text, nullif(trim(${a}cedula_pasaporte), ''), lower(trim(${a}nombre)))`;
const VIVA = `deleted_at IS NULL`;
const EN = `${diaSql('fecha')} BETWEEN :d::date AND :h::date`;
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const estados = (filas: { k: string; n: number }[]): Estados => {
  const o: Estados = { pendiente: 0, confirmada: 0, completada: 0, cancelada: 0, no_show: 0, otros: 0, total: 0 };
  for (const x of filas) { const k = (x.k in o && x.k !== 'total' ? x.k : 'otros') as keyof Estados; o[k] += x.n; o.total += x.n; }
  return o;
};
const tasa = (o: Estados, k: keyof Estados) => (o.total > 0 ? Math.round((o[k] / o.total) * 1000) / 10 : 0);

/**
 * `hastaSerie`: hasta dónde llegan la serie y el mapa de calor. Reportes los corta hoy (hasta_calc); el Dashboard los
 * lleva al final del período, con las citas ya agendadas, como dashboard-data.php ($rng). Los KPI siempre llegan hasta hoy.
 */
export async function bloqueCitas(R: RangoInfo, keys: string[], kpis: DatosRep['kpis'], hallazgos: Hallazgo[], hastaSerie = R.hasta_calc): Promise<CitasRep> {
  const act = { d: R.desde, h: R.hasta_calc }, prv = { d: R.prev_desde, h: R.prev_hasta }, ser = { d: R.desde, h: hastaSerie };
  const nk = keys.filter((k) => k <= R.hasta_calc).length, hastaHoy = (xs: number[]) => xs.slice(0, nk);
  const est = `SELECT estado AS k, count(*)::int AS n FROM agenda.citas WHERE ${VIVA} AND ${EN} GROUP BY 1`;
  const A = estados(await sel(est, act)), B = estados(await sel(est, prv));
  const filas = await sel<{ k: string; estado: string; t: number }>(`SELECT ${claveSql('fecha', R.agrupar)} AS k, estado, count(*)::int AS t FROM agenda.citas
    WHERE ${VIVA} AND ${EN} GROUP BY 1, 2`, ser);
  const porEst = Object.fromEntries((['pendiente', 'confirmada', 'completada', 'cancelada'] as const).map((e) => [e, serieDe(filas.filter((r) => r.estado === e), keys)])) as
    Record<'pendiente' | 'confirmada' | 'completada' | 'cancelada', number[]>;
  const total = serieDe(Object.values(filas.reduce<Record<string, { k: string; t: number }>>((a, r) => { (a[r.k] ??= { k: r.k, t: 0 }).t += r.t; return a; }, {})), keys);
  const tasaSerie = (e: 'completada' | 'cancelada') => total.map((t, i) => (t > 0 ? Math.round((porEst[e][i]! / t) * 1000) / 10 : 0));
  kpis.citas = kpi(A.total, B.total, hastaHoy(total));
  kpis.completadas = kpi(A.completada, B.completada, hastaHoy(porEst.completada));
  kpis.asistencia = kpi(tasa(A, 'completada'), tasa(B, 'completada'), hastaHoy(tasaSerie('completada')), 'pct');
  kpis.cancelacion = kpi(tasa(A, 'cancelada'), tasa(B, 'cancelada'), hastaHoy(tasaSerie('cancelada')), 'pct', true);

  const uni = `SELECT count(DISTINCT ${PID()})::int AS n FROM agenda.citas WHERE ${VIVA} AND estado <> 'cancelada' AND ${EN}`;
  const uniS = await sel<{ k: string; t: number }>(`SELECT ${claveSql('fecha', R.agrupar)} AS k, count(DISTINCT ${PID()})::int AS t FROM agenda.citas
    WHERE ${VIVA} AND estado <> 'cancelada' AND ${EN} GROUP BY 1`, act);
  kpis.atendidos = kpi((await uno<{ n: number }>(uni, act))?.n ?? 0, (await uno<{ n: number }>(uni, prv))?.n ?? 0, hastaHoy(serieDe(uniS, keys)));

  // Mapa de calor día (lunes = 0) × hora, sin canceladas; solo el rango de horas con actividad
  const L = `(fecha AT TIME ZONE 'America/Santo_Domingo')`;
  const heat = Array.from({ length: 7 }, () => Array<number>(24).fill(0)), dia = Array<number>(7).fill(0);
  for (const r of await sel<{ d: number; h: number; n: number }>(`SELECT (extract(isodow FROM ${L})::int - 1) AS d, extract(hour FROM ${L})::int AS h, count(*)::int AS n
      FROM agenda.citas WHERE ${VIVA} AND estado <> 'cancelada' AND ${EN} GROUP BY 1, 2`, ser)) { heat[r.d]![r.h] = r.n; dia[r.d]! += r.n; }
  let hmin = 23, hmax = 0;
  heat.forEach((f) => f.forEach((n, h) => { if (n > 0) { hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); } }));
  if (hmin > hmax) [hmin, hmax] = [7, 19];

  const estudios = await sel<{ k: string; n: number; completadas: number; canceladas: number }>(`SELECT coalesce(nullif(trim(estudio), ''), 'Sin estudio') AS k,
      count(*)::int AS n, count(*) FILTER (WHERE estado = 'completada')::int AS completadas, count(*) FILTER (WHERE estado = 'cancelada')::int AS canceladas
    FROM agenda.citas WHERE ${VIVA} AND ${EN} GROUP BY 1 ORDER BY n DESC LIMIT 10`, act);
  const origen = await sel<{ k: string; n: number }>(`SELECT coalesce(nullif(origen, ''), 'admin') AS k, count(*)::int AS n FROM agenda.citas
    WHERE ${VIVA} AND ${EN} GROUP BY 1 ORDER BY n DESC`, act);
  const ANT = `greatest((${L})::date - (fecha_registro AT TIME ZONE 'America/Santo_Domingo')::date, 0)`;
  const a = await uno<{ prom: number | null; m: number; b: number; c: number; e: number; n: number }>(`SELECT avg(${ANT})::float AS prom, count(*)::int AS n,
      count(*) FILTER (WHERE ${ANT} = 0)::int AS m, count(*) FILTER (WHERE ${ANT} BETWEEN 1 AND 3)::int AS b,
      count(*) FILTER (WHERE ${ANT} BETWEEN 4 AND 7)::int AS c, count(*) FILTER (WHERE ${ANT} > 7)::int AS e
    FROM agenda.citas WHERE ${VIVA} AND fecha_registro IS NOT NULL AND ${EN}`, act);
  const proximas = (await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.citas WHERE ${VIVA} AND estado IN ('pendiente', 'confirmada')
    AND fecha > now() AND fecha <= now() + interval '7 days'`, {}))?.n ?? 0;

  // Hallazgos automáticos
  const top = dia.indexOf(Math.max(...dia));
  if (dia.some((n) => n > 0)) hallazgos.push({ icono: 'calendar-days', tono: 'blue', txt: `El día con más pacientes es el ${DIAS[top]} (${dia[top]} ${dia[top] === 1 ? 'cita' : 'citas'}).` });
  let pd = -1, ph = 0, picoN = 0;
  heat.forEach((f, d) => f.forEach((n, h) => { if (n > picoN) { picoN = n; pd = d; ph = h; } }));
  if (pd >= 0) { const d = pd, h = ph; hallazgos.push({ icono: 'clock', tono: 'purple', txt: `Hora pico: ${DIAS[d]} a las ${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}` }); }
  const dc = kpis.cancelacion?.delta ?? null;
  if (dc !== null && Math.abs(dc) >= 10) hallazgos.push({ icono: dc > 0 ? 'trending-up' : 'trending-down', tono: dc > 0 ? 'red' : 'green',
    txt: `Las cancelaciones ${dc > 0 ? 'subieron' : 'bajaron'} ${Math.abs(dc)} % frente al período anterior.` });

  return {
    estados: A, estados_prev: B, serie: { ...porEst, total },
    embudo: [{ k: 'Agendadas', n: A.total }, { k: 'Confirmadas', n: A.confirmada + A.completada }, { k: 'Atendidas', n: A.completada }],
    heat: { m: heat, hmin, hmax }, dia_semana: dia, estudios, origen,
    anticipacion: a && a.n ? { promedio: Math.round((a.prom ?? 0) * 10) / 10, buckets: { 'Mismo día': a.m, '1–3 días': a.b, '4–7 días': a.c, 'Más de 7': a.e } } : null,
    proximas_7d: proximas,
  };
}

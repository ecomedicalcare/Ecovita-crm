import type { KpiRep, RangoInfo, RangoRep } from '@ecovita/shared';
import { hoyRd } from '../agenda/comun';

/**
 * Período del reporte (rpRango de includes/reportes-datos.php, igual regla):
 * - los totales y la comparación llegan solo hasta hoy;
 * - mes, mes anterior, trimestre y año se comparan con los mismos días del período anterior (1–16 oct contra 1–16 sep);
 *   el resto, con la misma cantidad de días justo antes;
 * - personalizado: hasta 1,100 días; fechas inválidas → este mes.
 * Las fechas son de Santo Domingo (hoyRd); se calcula con fechas UTC puras para no correr un día.
 */
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const F = (s: string) => new Date(`${s}T00:00:00Z`);
const S = (d: Date) => d.toISOString().slice(0, 10);
const masDias = (s: string, n: number) => { const d = F(s); d.setUTCDate(d.getUTCDate() + n); return S(d); };
const finMes = (s: string) => S(new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7), 0)));
const masMeses = (s: string, n: number) => { const d = F(s), dia = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  return S(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), Math.min(dia, +finMes(S(d)).slice(8, 10))))); };
const entre = (a: string, b: string) => Math.round((F(b).getTime() - F(a).getTime()) / 864e5);
const esFecha = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && S(F(s)) === s;
const corta = (s: string) => `${+s.slice(8, 10)} ${MESES[+s.slice(5, 7) - 1]!.slice(0, 3)} ${s.slice(0, 4)}`;

export function rangoRep(r0: string | null, d0?: string | null, h0?: string | null): RangoInfo {
  const hoy = hoyRd();
  let id = (['hoy', '7d', '30d', 'mes', 'mes_ant', 'trim', 'anio', 'custom'].includes(r0 ?? '') ? r0 : 'mes') as RangoRep, desde: string, hasta: string;
  if (id === 'hoy') desde = hasta = hoy;
  else if (id === '7d') [desde, hasta] = [masDias(hoy, -6), hoy];
  else if (id === '30d') [desde, hasta] = [masDias(hoy, -29), hoy];
  else if (id === 'mes_ant') { desde = masMeses(`${hoy.slice(0, 8)}01`, -1); hasta = finMes(desde); }
  else if (id === 'trim') { const q = Math.floor((+hoy.slice(5, 7) - 1) / 3); desde = `${hoy.slice(0, 4)}-${String(q * 3 + 1).padStart(2, '0')}-01`; hasta = finMes(masMeses(desde, 2)); }
  else if (id === 'anio') [desde, hasta] = [`${hoy.slice(0, 4)}-01-01`, `${hoy.slice(0, 4)}-12-31`];
  else if (id === 'custom' && esFecha(d0) && esFecha(h0)) {
    [desde, hasta] = d0 <= h0 ? [d0, h0] : [h0, d0];
    if (entre(desde, hasta) > 1100) desde = masDias(hasta, -1100);
  } else { id = 'mes'; desde = `${hoy.slice(0, 8)}01`; hasta = finMes(hoy); }
  let hc = hasta < hoy ? hasta : hoy;
  if (hc < desde) hc = desde;
  const len = Math.max(1, entre(desde, hc) + 1);
  const atras = ({ mes: -1, mes_ant: -1, trim: -3, anio: -12 } as Partial<Record<RangoRep, number>>)[id];
  let pd: string, ph: string;
  if (atras) {
    pd = masMeses(desde, atras); ph = masDias(pd, len - 1);
    if (id === 'mes_ant') ph = finMes(pd); // mes completo contra mes completo
    const finPrev = masDias(desde, -1);
    if (ph > finPrev) ph = finPrev; // nunca se pisa el período actual
  } else { ph = masDias(desde, -1); pd = masDias(ph, -(len - 1)); }
  const dias = entre(desde, hasta) + 1, agrupar = dias <= 62 ? 'dia' : dias <= 200 ? 'semana' : 'mes';
  const etiqueta = ({ hoy: 'Hoy', '7d': 'Últimos 7 días', '30d': 'Últimos 30 días', mes: `Este mes · ${MESES[+hoy.slice(5, 7) - 1]} ${hoy.slice(0, 4)}`,
    mes_ant: `Mes anterior · ${MESES[+desde.slice(5, 7) - 1]} ${desde.slice(0, 4)}`, trim: 'Este trimestre', anio: `Este año ${hoy.slice(0, 4)}` } as Partial<Record<RangoRep, string>>)[id]
    ?? `${corta(desde)} – ${corta(hasta)}`;
  return { id, desde, hasta, hasta_calc: hc, prev_desde: pd, prev_hasta: ph, agrupar, dias: len, etiqueta, hoy };
}

/** Las claves de la serie (día, lunes de cada semana o primero de cada mes), hasta 400. */
export function clavesSerie(desde: string, hasta: string, agr: RangoInfo['agrupar']): string[] {
  let d = desde;
  if (agr === 'semana') d = masDias(d, -((F(d).getUTCDay() + 6) % 7));
  if (agr === 'mes') d = `${d.slice(0, 8)}01`;
  const k: string[] = [];
  for (let g = 0; d <= hasta && g < 400; g++) { k.push(d); d = agr === 'semana' ? masDias(d, 7) : agr === 'mes' ? masMeses(d, 1) : masDias(d, 1); }
  return k;
}
/** Expresión SQL de la clave de serie para una columna timestamptz (en hora de Santo Domingo). */
export const claveSql = (col: string, agr: RangoInfo['agrupar']) => {
  const l = `(${col} AT TIME ZONE 'America/Santo_Domingo')`;
  return agr === 'semana' ? `date_trunc('week', ${l})::date::text` : agr === 'mes' ? `date_trunc('month', ${l})::date::text` : `${l}::date::text`;
};
export const diaSql = (col: string) => `(${col} AT TIME ZONE 'America/Santo_Domingo')::date`;
export const serieDe = (filas: { k: string; t: number }[] | null, keys: string[]) => {
  const m = new Map((filas ?? []).map((r) => [String(r.k).slice(0, 10), Number(r.t)]));
  return keys.map((k) => Math.round((m.get(k) ?? 0) * 100) / 100);
};
const r2 = (v: number) => Math.round(v * 100) / 100;
export const delta = (a: number | null, p: number | null) => (a === null || p === null || p === 0 ? null : Math.round(((a - p) / Math.abs(p)) * 1000) / 10);
export const kpi = (v: number | null, prev: number | null, serie: number[] | null = null, fmt: KpiRep['fmt'] = 'num', inv = false): KpiRep | undefined =>
  v === null ? undefined : { v: r2(v), prev: prev === null ? null : r2(prev), delta: delta(v, prev), serie, fmt, inv };

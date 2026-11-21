import { calcularReporte, type DatosRs } from './reporte-salud-calc.js';
import { UMBRALES_RS0, type UmbralesRs } from './reporte-salud-cfg.js';
import type { EvalRs } from './reporte-salud.js';

/**
 * Análisis del Reporte de salud (reporte-salud-3): tendencia del índice por trimestre (M7), «vs. período anterior» en
 * cada KPI (M7), comparación entre empresas (M8, solo interno). El detalle de los hábitos (M13), en reporte-salud-habitos. Puro: sin base.
 */

/** Trimestre de una fecha AAAA-MM-DD: «2026-T3». */
export const trimestreDe = (f: string) => `${f.slice(0, 4)}-T${Math.floor((Number(f.slice(5, 7)) - 1) / 3) + 1}`;
export const etiquetaTrim = (t: string) => `${t.slice(5)} ${t.slice(0, 4)}`;

/** Los `n` trimestres que terminan en el de `hasta` (el más viejo primero) y el primer día del más viejo. */
export function trimestres(hasta: string, n = 8): { lista: string[]; desde: string } {
  let y = Number(hasta.slice(0, 4)), q = Math.floor((Number(hasta.slice(5, 7)) - 1) / 3);
  const lista: string[] = [];
  for (let i = 0; i < n; i++) { lista.unshift(`${y}-T${q + 1}`); if (--q < 0) (q = 3, y--); }
  const [y0, t0] = lista[0]!.split('-T');
  return { lista, desde: `${y0}-${String((Number(t0) - 1) * 3 + 1).padStart(2, '0')}-01` };
}

/** Una persona = su última evaluación dentro de cada grupo (las evaluaciones vienen de la más reciente a la más vieja). */
function ultimas(evs: EvalRs[], todas: boolean) {
  if (todas) return evs;
  const vistos = new Set<number>();
  return evs.filter((e) => (vistos.has(e.paciente_id) ? false : (vistos.add(e.paciente_id), true)));
}

export interface PuntoTendRs { t: string; etiqueta: string; total: number; indice: number | null; color: string | null; referidos: number | null }

/** Índice por trimestre (M7). En modo empresa, un trimestre con menos de `minimo` evaluados no muestra el índice. */
export function tendenciaRs(evs: EvalRs[], lista: string[], todas: boolean, u: UmbralesRs = UMBRALES_RS0, minimo = 0): PuntoTendRs[] {
  const g = new Map<string, EvalRs[]>(lista.map((t) => [t, []]));
  for (const e of evs) g.get(trimestreDe(e.fecha))?.push(e);
  return lista.map((t) => {
    const grupo = ultimas(g.get(t)!, todas);
    const { datos: d } = calcularReporte(grupo, null, u);
    const ok = d.total > 0 && d.total >= minimo;
    return { t, etiqueta: etiquetaTrim(t), total: d.total, indice: ok ? d.indice!.valor : null, color: ok ? d.indice!.color : null,
      referidos: ok ? Math.round((d.kpi.referido * 1000) / d.total) / 10 : null };
  });
}

/**
 * El período anterior de la misma duración (para «vs. período anterior»). Si el filtro son meses completos (del día 1 al
 * último del mes), el anterior son los mismos meses justo antes (jul–sep → abr–jun); si no, los mismos días.
 */
export function periodoAnterior(desde: string, hasta: string): { desde: string; hasta: string } | null {
  const a = Date.parse(`${desde}T00:00:00Z`), b = Date.parse(`${hasta}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  const dia = 86_400_000, f = (x: number) => new Date(x).toISOString().slice(0, 10);
  const fin = new Date(b + dia);
  if (desde.endsWith('-01') && fin.getUTCDate() === 1) {
    const meses = (fin.getUTCFullYear() - Number(desde.slice(0, 4))) * 12 + fin.getUTCMonth() - (Number(desde.slice(5, 7)) - 1);
    const ini = new Date(a); ini.setUTCMonth(ini.getUTCMonth() - meses);
    return { desde: f(ini.getTime()), hasta: f(a - dia) };
  }
  const dur = (b - a) / dia + 1;
  return { desde: f(a - dur * dia), hasta: f(a - dia) };
}

/** Lo que el pulso compara con el período anterior: total, índice y cada clasificación en %. */
export interface AnteriorRs { desde: string; hasta: string; total: number; indice: number | null; pct: Record<'sano' | 'tratado' | 'referido' | 'enfermo_sin_tratamiento', number> }
export function resumenAnterior(d: DatosRs, desde: string, hasta: string): AnteriorRs {
  const p = (n: number) => (d.total ? Math.round((n * 1000) / d.total) / 10 : 0);
  return { desde, hasta, total: d.total, indice: d.indice?.valor ?? null,
    pct: { sano: p(d.kpi.sano), tratado: p(d.kpi.tratado), referido: p(d.kpi.referido), enfermo_sin_tratamiento: p(d.kpi.enfermo_sin_tratamiento) } };
}

export interface ComparaRs {
  empresa_id: number; empresa: string; total: number; indice: number | null; nivel: string; color: string;
  referidos: number; sinTratamiento: number; tabaco: number; alcohol: number; sedentarismo: number; pendientes: number;
}

/** Comparar empresas (M8): una fila por empresa con su índice, % referidos y hábitos; de la peor a la mejor. */
export function compararRs(evs: EvalRs[], todas: boolean, u: UmbralesRs = UMBRALES_RS0): ComparaRs[] {
  const g = new Map<number, EvalRs[]>();
  for (const e of evs) if (e.empresa_id) g.set(e.empresa_id, [...(g.get(e.empresa_id) ?? []), e]);
  const r: ComparaRs[] = [];
  for (const [id, lista] of g) {
    const grupo = ultimas(lista, todas), { datos: d } = calcularReporte(grupo, null, u), t = d.total;
    const p = (n: number) => (t ? Math.round((n * 1000) / t) / 10 : 0);
    r.push({ empresa_id: id, empresa: grupo[0]!.empresa ?? `Empresa ${id}`, total: t, indice: d.indice?.valor ?? null, nivel: d.indice?.nivel ?? '—', color: d.indice?.color ?? '#94a3b8',
      referidos: p(d.kpi.referido), sinTratamiento: p(d.kpi.enfermo_sin_tratamiento), tabaco: p(d.habitos.tabaco.si), alcohol: p(d.habitos.alcohol.si),
      sedentarismo: p(d.actividad.sedentarismo), pendientes: p(d.kpi.pendientes) });
  }
  return r.sort((a, b) => (a.indice ?? 101) - (b.indice ?? 101) || b.total - a.total);
}

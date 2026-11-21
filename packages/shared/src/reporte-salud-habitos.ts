import type { EvalRs } from './reporte-salud.js';

/** Detalle de los hábitos del Reporte de salud (M13, reporte-salud-3). Puro: sin base. */
export type HabRs = 'tabaco' | 'alcohol' | 'drogas';
export type DetalleHabRs = Record<HabRs, { detalle: string; cantidad: number }[]>;

/** Lo que cada persona escribió de su hábito (cigarrillos al día, frecuencia del alcohol…), agrupado y contado. */
export function detalleHabitos(evs: EvalRs[], max = 6): DetalleHabRs {
  const r = {} as DetalleHabRs;
  for (const h of ['tabaco', 'alcohol', 'drogas'] as HabRs[]) {
    const m = new Map<string, { detalle: string; cantidad: number }>();
    for (const e of evs) {
      if (!e.habitos[h].si) continue;
      const t = e.habitos[h].detalle.replace(/\s+/g, ' ').trim().replace(/[.;,]+$/, '');
      const k = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') || '—';
      const x = m.get(k) ?? { detalle: t ? t[0]!.toUpperCase() + t.slice(1) : 'Sin detalle', cantidad: 0 };
      x.cantidad++; m.set(k, x);
    }
    r[h] = [...m.values()].sort((a, b) => b.cantidad - a.cantidad).slice(0, max);
  }
  return r;
}


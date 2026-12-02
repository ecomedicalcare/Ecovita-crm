import type { CitaAgenda } from '@ecovita/shared';
import { minutos } from '../util';

type Carril = { col: number; cols: number };

/**
 * Prueba de carga (Carlos, 2-dic-2026: 50+ citas en un día): si un grupo de citas que se cruzan pide más carriles de los
 * que caben en la columna, se muestran los primeros maxL carriles y las demás se juntan, por franja, en una pastilla «+N»
 * en la franja libre de la derecha. Así nunca quedan tiras ilegibles; la pastilla abre la ventana del día con todas.
 */
export function apilar(citas: CitaAgenda[], lay: Map<number, Carril>, maxL: number, slot: number) {
  const visibles: { c: CitaAgenda; l: Carril }[] = [];
  const mas = new Map<number, number>();
  for (const c of citas) {
    if (!c.hora) continue;
    const l = lay.get(c.id) ?? { col: 0, cols: 1 };
    if (l.cols <= maxL) visibles.push({ c, l });
    else if (l.col < maxL) visibles.push({ c, l: { col: l.col, cols: maxL } });
    else { const m = Math.floor(minutos(c.hora) / slot) * slot; mas.set(m, (mas.get(m) ?? 0) + 1); }
  }
  return { visibles, mas: [...mas].map(([min, n]) => ({ min, n })) };
}

/** Cuántos carriles caben: el ancho de una columna entre el ancho mínimo legible de una cita (nunca menos de 2). */
export const anchoColumna = (anchoCuerpo: number, columnas: number) => (anchoCuerpo - 56) / Math.max(1, columnas) - 44;
export const carrilesQueCaben = (anchoCuerpo: number, columnas: number, detalle?: boolean) =>
  anchoCuerpo ? Math.max(1, Math.floor(anchoColumna(anchoCuerpo, columnas) / (detalle ? 150 : 72))) : 2;

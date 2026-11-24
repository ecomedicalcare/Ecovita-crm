import { leerPreferencias } from '@/marco/prepintado';

/**
 * «Filas por página» de Personalizar › Página de listado: la opción de la lista más cercana a la que eligió la persona,
 * o null si eligió «La de cada lista». La usan las listas que dejan elegir cuántas filas ver.
 */
export function filasPreferidas(opciones: readonly number[]): number | null {
  const n = Number(leerPreferencias().listas?.porPagina);
  if (!n) return null;
  return opciones.reduce((a, x) => (Math.abs(x - n) < Math.abs(a - n) ? x : a), opciones[0]!);
}

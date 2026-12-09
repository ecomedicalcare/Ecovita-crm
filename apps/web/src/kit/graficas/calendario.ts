import { corta } from '../formato';

/** Días de la semana para el eje de filas de un mapa de calor tipo calendario (de lunes a domingo). */
export const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/**
 * Pone una serie diaria (fecha ISO, la más vieja primero) en una cuadrícula día de la semana × semana, para MapaCalor.
 * Las columnas se llaman «Semana del …» y el eje lleva solo la fecha del lunes.
 */
export function calendarioSemanas(serie: { f: string; n: number }[]) {
  if (!serie.length) return { valores: [] as number[][], columnas: [] as string[], eje: [] as string[] };
  const ini = new Date(`${serie[0]!.f}T12:00:00Z`), off = (ini.getUTCDay() + 6) % 7, sem = Math.ceil((off + serie.length) / 7);
  const valores = DIAS_SEMANA.map(() => Array<number>(sem).fill(0));
  serie.forEach((x, i) => { valores[(off + i) % 7]![Math.floor((off + i) / 7)] = x.n; });
  const lunes = Array.from({ length: sem }, (_, c) => new Date(ini.getTime() + (c * 7 - off) * 864e5).toISOString().slice(0, 10));
  return { valores, columnas: lunes.map((d) => `Semana del ${corta(d)}`), eje: lunes.map(corta) };
}

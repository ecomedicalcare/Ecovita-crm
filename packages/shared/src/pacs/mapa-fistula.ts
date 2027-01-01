import { z } from 'zod';
import type { PropuestaMapa } from './mapa-calculos.js';

/**
 * map-4 · mapeo para fístula de hemodiálisis (decisión de Carlos del 22-dic-2026: paso propio y criterios KDOQI 2019).
 * Por lado, una tabla de puntos con diámetro, diámetro con torniquete y profundidad; la hiperemia reactiva de la radial y
 * la prueba de Allen. El sistema dice qué punto cumple y propone el acceso más distal posible; el médico decide (P0).
 */
export const PUNTOS_FAV = [
  { k: 'cef_mun', t: 'Cefálica · muñeca', vaso: 'vena' },
  { k: 'cef_ant', t: 'Cefálica · antebrazo', vaso: 'vena' },
  { k: 'cef_codo', t: 'Cefálica · codo', vaso: 'vena' },
  { k: 'cef_bra', t: 'Cefálica · brazo', vaso: 'vena' },
  { k: 'bas_ant', t: 'Basílica · antebrazo', vaso: 'vena' },
  { k: 'bas_bra', t: 'Basílica · brazo', vaso: 'vena' },
  { k: 'rad_mun', t: 'Radial · muñeca', vaso: 'arteria' },
  { k: 'braq_codo', t: 'Braquial · codo', vaso: 'arteria' },
] as const;
export type PuntoFav = (typeof PUNTOS_FAV)[number]['k'];

const mm = z.number().min(0).max(30).nullable().optional();
export const medidaFavZ = z.object({ d: mm, dt: mm, prof: mm }).partial();
export const ladoFavZ = z.object({
  puntos: z.partialRecord(z.enum(PUNTOS_FAV.map((p) => p.k) as [PuntoFav, ...PuntoFav[]]), medidaFavZ).default({}),
  hiperemia: z.enum(['si', 'no']).optional(),
  allen: z.enum(['normal', 'anormal']).optional(),
});
export const favZ = z.object({ D: ladoFavZ, I: ladoFavZ }).partial();
export type MedidaFav = z.infer<typeof medidaFavZ>;
export type LadoFav = z.infer<typeof ladoFavZ>;

export interface CriteriosFav { venaMm: number; venaTorniqueteMm: number; profMaxMm: number; arteriaMm: number }
/** KDOQI 2019: vena de 2,5 mm (2,0 mm con torniquete) a 6 mm o menos de la piel; arteria de 2,0 mm. */
export const CRITERIOS_FAV: CriteriosFav = { venaMm: 2.5, venaTorniqueteMm: 2, profMaxMm: 6, arteriaMm: 2 };
export const CRITERIO_FAV = 'KDOQI 2019: vena de 2,5 mm o más (2,0 mm con torniquete) a 6 mm o menos de la piel; arteria de 2,0 mm o más. Se prefiere lo más distal';

export type EstadoPuntoFav = 'apto' | 'profunda' | 'pequena' | 'sin_medir';
export const ESTADO_PUNTO_FAV: Record<EstadoPuntoFav, string> = { apto: 'Cumple', profunda: 'Profunda', pequena: 'Pequeña', sin_medir: 'Sin medir' };

export function puntoFav(k: PuntoFav, m: MedidaFav | undefined, c: CriteriosFav = CRITERIOS_FAV): EstadoPuntoFav {
  const d = m?.d ?? null, dt = m?.dt ?? null;
  if (d == null && dt == null) return 'sin_medir';
  if (PUNTOS_FAV.find((p) => p.k === k)?.vaso === 'arteria') return (d ?? 0) >= c.arteriaMm ? 'apto' : 'pequena';
  if (!((d ?? 0) >= c.venaMm || (dt ?? 0) >= c.venaTorniqueteMm)) return 'pequena';
  return m?.prof != null && m.prof > c.profMaxMm ? 'profunda' : 'apto';
}

export type AccesoFav = 'radiocefalica' | 'braquiocefalica' | 'braquiobasilica' | 'ninguno' | 'sin_arteria';
const ACCESO: Record<AccesoFav, string> = {
  radiocefalica: 'Fístula radiocefálica (muñeca)', braquiocefalica: 'Fístula braquiocefálica (codo)',
  braquiobasilica: 'Fístula braquiobasílica con transposición', ninguno: 'Sin vena adecuada: valorar injerto',
  sin_arteria: 'Falta medir la arteria para proponer el acceso',
};

/** El acceso que propone el sistema para un lado: el más distal cuya arteria y vena cumplen. Null si no se midió nada. */
export function accesoFav(l: LadoFav | undefined, c: CriteriosFav = CRITERIOS_FAV): PropuestaMapa<AccesoFav> | null {
  const ps = l?.puntos ?? {};
  if (!Object.values(ps).some((m) => m && (m.d != null || m.dt != null))) return null;
  const e = (k: PuntoFav) => puntoFav(k, ps[k], c), ok = (k: PuntoFav) => e(k) === 'apto';
  const grado: AccesoFav = ok('rad_mun') && ok('cef_mun') && e('cef_ant') !== 'pequena' ? 'radiocefalica'
    : ok('braq_codo') && ok('cef_codo') && e('cef_bra') !== 'pequena' ? 'braquiocefalica'
    // La basílica del brazo se transpone: su profundidad no la descarta.
    : ok('braq_codo') && ['apto', 'profunda'].includes(e('bas_bra')) ? 'braquiobasilica'
    // Venas medidas sin ninguna arteria: no es que falte la vena, falta la arteria.
    : PUNTOS_FAV.some((p) => p.vaso === 'vena' && ['apto', 'profunda'].includes(e(p.k))) && !PUNTOS_FAV.some((p) => p.vaso === 'arteria' && ps[p.k]?.d != null)
      ? 'sin_arteria' : 'ninguno';
  const notas: string[] = [];
  if (grado === 'radiocefalica' && l?.hiperemia === 'no') notas.push('la hiperemia reactiva no la apoya');
  if (grado === 'radiocefalica' && l?.allen === 'anormal') notas.push('prueba de Allen anormal: revisa la circulación de la mano');
  if (PUNTOS_FAV.some((p) => e(p.k) === 'profunda')) notas.push('hay venas profundas que necesitarían superficialización');
  return { grado, texto: [ACCESO[grado], ...notas].join('; '), criterio: CRITERIO_FAV };
}

/** map-4 · tabla de la hoja impresa: un renglón por punto medido, con «Ø / torniquete / profundidad» y si cumple. */
export interface FilaFav { punto: string; D: string; I: string }
const n = (v: number | null | undefined) => (v == null ? '—' : v.toLocaleString('es-DO', { maximumFractionDigits: 1 }));
export function filasFav(fav: Partial<Record<'D' | 'I', LadoFav>> | undefined): { filas: FilaFav[]; acceso: Partial<Record<'D' | 'I', string>> } {
  const celda = (l: 'D' | 'I', k: PuntoFav) => {
    const m = fav?.[l]?.puntos?.[k], e = puntoFav(k, m);
    return e === 'sin_medir' ? '' : `${n(m?.d)} / ${n(m?.dt)} / ${n(m?.prof)} · ${ESTADO_PUNTO_FAV[e]}`;
  };
  const filas = PUNTOS_FAV.map((p) => ({ punto: p.t, D: celda('D', p.k), I: celda('I', p.k) })).filter((f) => f.D || f.I);
  const acceso: Partial<Record<'D' | 'I', string>> = {};
  for (const l of ['D', 'I'] as const) { const a = accesoFav(fav?.[l]); if (a) acceso[l] = a.texto; }
  return { filas, acceso };
}

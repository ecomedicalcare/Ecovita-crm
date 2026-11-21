import type { Estilo, Formato, Receta } from './tipos';

/**
 * Hojas (pulgadas, en vertical) y su orientación. La orientación elegida SIEMPRE se respeta (el CRM a veces la ignoraba
 * en la cuadrícula). Capacidad por hoja según el estilo y el tamaño: en hojas grandes (Oficio, Legal, Tabloide) la
 * cuadrícula admite 12 o más sin que las imágenes queden ilegibles.
 */
export const HOJAS: Record<Exclude<Formato, 'personalizado'>, { l: string; w: number; h: number }> = {
  carta: { l: 'Carta (8.5 × 11 pulg.)', w: 8.5, h: 11 }, a4: { l: 'A4 (21 × 29.7 cm)', w: 8.268, h: 11.693 }, a5: { l: 'A5 (14.8 × 21 cm)', w: 5.827, h: 8.268 },
  legal: { l: 'Legal (8.5 × 14 pulg.)', w: 8.5, h: 14 }, oficio: { l: 'Oficio (8.5 × 13 pulg.)', w: 8.5, h: 13 }, tabloide: { l: 'Tabloide (11 × 17 pulg.)', w: 11, h: 17 },
  '10x15': { l: '10 × 15 cm', w: 3.937, h: 5.906 }, '13x18': { l: '13 × 18 cm', w: 5.118, h: 7.087 }, '20x25': { l: '20 × 25 cm', w: 7.874, h: 9.843 },
  cuadrado: { l: 'Cuadrado (8 × 8 pulg.)', w: 8, h: 8 },
};

/** Ancho y alto reales de la hoja en pulgadas, ya en la orientación elegida. */
export function hojaIn(r: Pick<Receta, 'formato' | 'orientacion' | 'personalizado'>): [number, number] {
  let w: number, h: number;
  if (r.formato === 'personalizado') { w = r.personalizado.w_mm / 25.4; h = r.personalizado.h_mm / 25.4; }
  else ({ w, h } = HOJAS[r.formato] ?? HOJAS.carta);
  const ancha = r.orientacion === 'horizontal';
  if (w !== h && ancha !== w > h) [w, h] = [h, w];
  return [w, h];
}

/** Cuántas imágenes caben por hoja antes de pasar a otra página (más allá se pagina en vez de achicar). */
export function capacidad(estilo: Estilo, r: Pick<Receta, 'formato' | 'orientacion' | 'personalizado'>): number {
  const [w, h] = hojaIn(r), f = Math.max(0.5, (w * h) / (8.5 * 11)); // relación con una Carta
  const base: Record<Estilo, number> = { cuadricula: 12, mosaico: 12, marco: 9, pila: 9, contacto: 20, libre: 16 };
  if (estilo === 'libre') return 16; // el Layout libre usa una sola hoja
  return Math.max(estilo === 'contacto' ? 6 : 2, Math.round(base[estilo] * Math.min(1.7, Math.max(0.6, f))));
}

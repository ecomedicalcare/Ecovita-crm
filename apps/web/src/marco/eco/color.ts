export type Color = readonly [number, number, number];

/** Un tono de tokens-eco-esfera.css para el lienzo. El compilador acorta los que puede: #ffffff llega como #fff. */
export function color(v: string): Color {
  const h = v.trim().slice(1), n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

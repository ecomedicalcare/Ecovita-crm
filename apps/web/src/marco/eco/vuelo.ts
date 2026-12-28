import type { Lugar } from './esfera';

/** eco-17 · La red llena esta parte de su icono; el resto es el cristal oscuro que la rodea. */
export const DE_ORBE = 0.86;

/** eco-15 · Las cuentas del vuelo de la esfera, aparte del lienzo para poder probarlas. */
export interface Caja { left: number; top: number; right: number; bottom: number; width: number; height: number }
const suave = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

/** Dónde va en el momento `k` (0 a 1) de un vuelo en arco: sube un poco y cae sobre su destino, como si saltara. */
export function curva(de: Lugar, a: Lugar, k: number): Lugar {
  if (k >= 1) return a;
  const u = suave(Math.max(0, k)), dx = a.x - de.x, dy = a.y - de.y, largo = Math.hypot(dx, dy) || 1, alto = Math.min(120, largo * 0.22), lado = dx >= 0 ? 1 : -1;
  // El arco se abre hacia arriba; en un vuelo vertical, hacia un lado
  const cx = (de.x + a.x) / 2 + (dy / largo) * alto * lado, cy = (de.y + a.y) / 2 - (Math.abs(dx) / largo) * alto;
  const en = (p: number, c: number, q: number) => (1 - u) ** 2 * p + 2 * (1 - u) * u * c + u * u * q;
  return { x: en(de.x, cx, a.x), y: en(de.y, cy, a.y), r: de.r + (a.r - de.r) * u };
}

const R = 18, AIRE = 10;
/** Al lado de lo que ilumina, sin taparlo: a la izquierda, a la derecha, encima o, si no cabe, en su esquina. Si es su propio botón, se posa en él. */
export function juntoA(c: Caja, { ancho, alto }: { ancho: number; alto: number }, casa: Lugar): Lugar {
  if (c.width < 140 && casa.x > c.left && casa.x < c.right && casa.y > c.top && casa.y < c.bottom) return { ...casa, r: Math.min(c.width, c.height) * 0.34 };
  const hace = R + AIRE, y = Math.max(hace, Math.min(alto - hace, c.top + Math.min(c.height / 2, 40)));
  if (c.left >= hace * 2) return { x: c.left - hace, y, r: R };
  if (c.right <= ancho - hace * 2) return { x: c.right + hace, y, r: R };
  if (c.top >= hace * 2) return { x: Math.max(hace, Math.min(ancho - hace, c.left + 40)), y: c.top - hace, r: R };
  return { x: Math.min(ancho, c.right) - hace, y: Math.max(hace, c.top + hace), r: R };
}

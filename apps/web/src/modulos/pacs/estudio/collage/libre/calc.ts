import type { LibreItem } from '../motor/tipos';
import { altoProp } from '../motor/libre';

/**
 * Cálculos del Layout libre (todo en fracciones de la hoja): recuadro real de cada imagen (con la proporción bloqueada
 * el alto sale de la imagen), guías inteligentes (bordes y centros de la hoja y de las demás imágenes), cuadrícula,
 * alinear, distribuir e igualar tamaño.
 */
export interface Caja { x: number; y: number; w: number; h: number }
export interface Hoja { W: number; H: number; ar: (id: number) => number }
export const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function caja(x: LibreItem, h: Hoja): Caja {
  if (x.libre) return { x: x.x, y: x.y, w: x.w, h: x.h };
  const hh = altoProp(x.w, h.ar(x.id), h.W, h.H), cy = x.y + x.h / 2;
  return { x: x.x, y: cy - hh / 2, w: x.w, h: hh };
}
/** Guarda el recuadro real (alto efectivo) para que mover y deshacer no salten. */
export const fijar = (x: LibreItem, h: Hoja): LibreItem => { const c = caja(x, h); return { ...x, ...c }; };

export interface Guia { eje: 'x' | 'y'; v: number }
/** Ajusta un desplazamiento para que algún borde o centro de `c` caiga en una guía cercana (umbral en fracción). */
export function iman(c: Caja, otras: Caja[], ux: number, uy: number): { dx: number; dy: number; guias: Guia[] } {
  const xs = [0, 0.5, 1, ...otras.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])], ys = [0, 0.5, 1, ...otras.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
  const mejor = (pts: number[], lineas: number[], u: number) => {
    let b: { d: number; v: number } | null = null;
    for (const p of pts) for (const l of lineas) { const d = l - p; if (Math.abs(d) <= u && (!b || Math.abs(d) < Math.abs(b.d))) b = { d, v: l }; }
    return b;
  };
  const bx = mejor([c.x, c.x + c.w / 2, c.x + c.w], xs, ux), by = mejor([c.y, c.y + c.h / 2, c.y + c.h], ys, uy);
  const guias: Guia[] = []; if (bx) guias.push({ eje: 'x', v: bx.v }); if (by) guias.push({ eje: 'y', v: by.v });
  return { dx: bx?.d ?? 0, dy: by?.d ?? 0, guias };
}
export const CUADRO = 1 / 40;
export const aCuadro = (v: number) => Math.round(v / CUADRO) * CUADRO;

type Lado = 'izq' | 'cx' | 'der' | 'arr' | 'cy' | 'aba';
/** Alinear: con una sola imagen, respecto a la hoja; con varias, respecto al conjunto elegido. */
export function alinear(l: LibreItem[], sel: number[], lado: Lado, h: Hoja): LibreItem[] {
  const cs = l.filter((x) => sel.includes(x.id)).map((x) => caja(x, h)); if (!cs.length) return l;
  const ref = cs.length === 1 ? { x: 0, y: 0, w: 1, h: 1 } : { x: Math.min(...cs.map((c) => c.x)), y: Math.min(...cs.map((c) => c.y)), w: Math.max(...cs.map((c) => c.x + c.w)) - Math.min(...cs.map((c) => c.x)), h: Math.max(...cs.map((c) => c.y + c.h)) - Math.min(...cs.map((c) => c.y)) };
  return l.map((x) => {
    if (!sel.includes(x.id)) return x;
    const c = caja(x, h), n = { ...x, ...c };
    if (lado === 'izq') n.x = ref.x; if (lado === 'der') n.x = ref.x + ref.w - c.w; if (lado === 'cx') n.x = ref.x + (ref.w - c.w) / 2;
    if (lado === 'arr') n.y = ref.y; if (lado === 'aba') n.y = ref.y + ref.h - c.h; if (lado === 'cy') n.y = ref.y + (ref.h - c.h) / 2;
    return n;
  });
}
/** Distribuir (3 o más): el mismo espacio entre una y otra, entre la primera y la última. */
export function distribuir(l: LibreItem[], sel: number[], eje: 'x' | 'y', h: Hoja): LibreItem[] {
  const xs = l.filter((x) => sel.includes(x.id)).map((x) => ({ id: x.id, c: caja(x, h) }));
  if (xs.length < 3) return l;
  const p = eje === 'x' ? 'x' : 'y', t = eje === 'x' ? 'w' : 'h';
  xs.sort((a, b) => a.c[p] - b.c[p]);
  const ini = xs[0]!.c[p], fin = xs[xs.length - 1]!.c[p] + xs[xs.length - 1]!.c[t], total = xs.reduce((s, x) => s + x.c[t], 0), gap = (fin - ini - total) / (xs.length - 1);
  let pos = ini; const nuevo = new Map<number, number>();
  for (const x of xs) { nuevo.set(x.id, pos); pos += x.c[t] + gap; }
  return l.map((x) => (nuevo.has(x.id) ? { ...x, ...caja(x, h), [p]: nuevo.get(x.id)! } : x));
}
/** Igualar tamaño: todas toman el ancho de la primera elegida (y su alto si tienen proporción libre). */
export function igualar(l: LibreItem[], sel: number[], h: Hoja): LibreItem[] {
  const base = l.find((x) => x.id === sel[0]); if (!base || sel.length < 2) return l;
  const b = caja(base, h);
  return l.map((x) => { if (!sel.includes(x.id) || x.id === base.id) return x; const c = caja(x, h), cx = c.x + c.w / 2, cy = c.y + c.h / 2, n = { ...x, w: b.w, h: x.libre ? b.h : altoProp(b.w, h.ar(x.id), h.W, h.H) };
    return { ...n, x: cx - n.w / 2, y: cy - n.h / 2 }; });
}
export function orden(l: LibreItem[], sel: number[], frente: boolean): LibreItem[] {
  const zs = l.map((x) => x.z), top = Math.max(...zs), bot = Math.min(...zs); let k = 0;
  return l.map((x) => (sel.includes(x.id) ? { ...x, z: frente ? top + 1 + k++ : bot - 1 - k++ } : x)).map((x, _, a) => ({ ...x, z: x.z - Math.min(...a.map((y) => y.z)) }));
}

import type { Rect } from './tipos';

/** Utilidades de geometría del collage (contener, centrar, cuadrícula óptima y filas justificadas por partición lineal). */
export const contener = (a: number, w: number, h: number) => { const iw = Math.min(w, h * a); return { w: iw, h: iw / a }; };
/** Recuadro de la imagen dentro de su espacio: el espacio entero (cubrir) o la imagen completa centrada. */
export function marco(a: number, r: Rect, cubrir: boolean): Rect {
  if (cubrir || r.w <= 0 || r.h <= 0) return { ...r };
  const c = contener(a, r.w, r.h);
  return { x: r.x + (r.w - c.w) / 2, y: r.y + (r.h - c.h) / 2, w: c.w, h: c.h };
}
export const areaVisible = (ars: number[], rects: Rect[]) => ars.reduce((t, a, i) => { const c = contener(a, rects[i]!.w, rects[i]!.h); return t + c.w * c.h; }, 0);

/**
 * La mejor cuadrícula para n imágenes en W × H: la que muestra más imagen (sin recortar), con una penalidad por casillas
 * vacías, y siempre con la forma de la hoja: en horizontal, columnas ≥ filas (corrige la de 6, que salía 2 × 3 en horizontal).
 */
export function mejorCuadricula(ars: number[], W: number, H: number, gap: number, reservaY = 0) {
  const n = ars.length; let mejor: { cols: number; rows: number; cw: number; ch: number; p: number } | null = null;
  const ancha = W > H * 1.05, alta = H > W * 1.05;
  // La disposición sigue a la hoja: horizontal → al menos tantas columnas como filas; vertical → al revés (si se puede)
  const sigue = (c: number, r: number) => (ancha ? c >= r : alta ? r >= c : true);
  const hay = Array.from({ length: n }, (_, i) => i + 1).some((c) => sigue(c, Math.ceil(n / c)));
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    if (rows > 1 && cols * (rows - 1) >= n) continue;
    if (hay && !sigue(cols, rows)) continue;
    const cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (rows - 1)) / rows - reservaY;
    if (cw <= 4 || ch <= 4) continue;
    const area = ars.reduce((t, a) => { const c = contener(a, cw, ch); return t + c.w * c.h; }, 0);
    const p = area * (1 - (rows * cols - n) * 0.04);
    if (!mejor || p > mejor.p) mejor = { cols, rows, cw, ch, p };
  }
  return mejor ?? { cols: n, rows: 1, cw: W / n, ch: H, p: 0 };
}

/** Rectángulos de la cuadrícula (bloque compacto y centrado; la última fila incompleta, centrada). */
export function rectsCuadricula(ars: number[], caja: Rect, gap: number, cubrir: boolean): Rect[] {
  const g = mejorCuadricula(ars, caja.w, caja.h, gap);
  let { cw, ch } = g;
  if (!cubrir) { cw = Math.min(cw, Math.max(...ars.map((a) => contener(a, g.cw, g.ch).w))); ch = Math.min(ch, Math.max(...ars.map((a) => contener(a, g.cw, g.ch).h))); }
  const bw = g.cols * cw + gap * (g.cols - 1), bh = g.rows * ch + gap * (g.rows - 1), x0 = caja.x + (caja.w - bw) / 2, y0 = caja.y + (caja.h - bh) / 2;
  return ars.map((_, i) => {
    const row = Math.floor(i / g.cols), enFila = Math.min(g.cols, ars.length - row * g.cols), col = i - row * g.cols;
    return { x: x0 + ((g.cols - enFila) * (cw + gap)) / 2 + col * (cw + gap), y: y0 + row * (ch + gap), w: cw, h: ch };
  });
}

/** Partición lineal óptima: reparte la secuencia en k filas con la suma de proporciones más pareja. */
export function particion(ars: number[], k: number): number[][] {
  const n = ars.length;
  if (k >= n) return ars.map((_, i) => [i]);
  if (k <= 1) return [ars.map((_, i) => i)];
  const pre = [0]; for (const a of ars) pre.push(pre[pre.length - 1]! + a);
  const obj = pre[n]! / k, costo = (i: number, j: number) => (pre[j]! - pre[i]! - obj) ** 2;
  const dp = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Infinity)), corte = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(0));
  dp[0]![0] = 0;
  for (let f = 1; f <= k; f++) for (let j = f; j <= n; j++) for (let i = f - 1; i < j; i++) { const v = dp[f - 1]![i]! + costo(i, j); if (v < dp[f]![j]!) { dp[f]![j] = v; corte[f]![j] = i; } }
  const grupos: number[][] = []; let j = n;
  for (let f = k; f >= 1; f--) { const i = corte[f]![j]!; grupos.unshift(Array.from({ length: j - i }, (_, t) => i + t)); j = i; }
  return grupos;
}

/** Filas justificadas (todas del mismo ancho, cada imagen con su proporción): sin recortes ni huecos dentro de la fila. */
export function justificado(ars: number[], caja: Rect, gap: number, cubrir: boolean, maxFilas = ars.length): Rect[] {
  const n = ars.length; if (!n) return [];
  let mejor: { filas: { g: number[]; h: number }[]; alto: number; dispo: number; esc: number; p: number } | null = null;
  for (let k = 1; k <= Math.min(n, maxFilas); k++) {
    const filas = particion(ars, k).map((g) => ({ g, h: (caja.w - gap * (g.length - 1)) / g.reduce((t, i) => t + ars[i]!, 0) }));
    const alto = filas.reduce((t, f) => t + f.h, 0), dispo = caja.h - gap * (k - 1);
    if (dispo <= 0) continue;
    const esc = Math.min(1, dispo / alto), p = cubrir ? -Math.abs(Math.log(dispo / alto)) : (alto * esc * caja.w * esc) / (caja.w * caja.h);
    if (!mejor || p > mejor.p + 1e-9) mejor = { filas, alto, dispo, esc, p };
  }
  if (!mejor) return ars.map(() => ({ x: caja.x, y: caja.y, w: 0, h: 0 }));
  const fy = cubrir ? mejor.dispo / mejor.alto : mejor.esc, fx = cubrir ? 1 : mejor.esc;
  let y = caja.y + (caja.h - (mejor.alto * fy + gap * (mejor.filas.length - 1))) / 2;
  const rects: Rect[] = new Array(n);
  for (const f of mejor.filas) {
    const h = f.h * fy, ancho = f.g.reduce((t, i) => t + ars[i]! * f.h * fx, 0) + gap * (f.g.length - 1);
    let x = caja.x + (caja.w - ancho) / 2;
    for (const i of f.g) { const w = ars[i]! * f.h * fx; rects[i] = { x, y, w, h }; x += w + gap; }
    y += h + gap;
  }
  return rects;
}

/** Generador repetible (para «Mezclar» y la Pila). */
export function azar(semilla: number) { let s = Math.abs(Math.floor(semilla)) % 233280 || 42; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

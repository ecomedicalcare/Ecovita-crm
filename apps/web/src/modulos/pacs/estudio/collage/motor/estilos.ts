import type { Disposicion, Item, Receta, Rect } from './tipos';
import { azar, contener, marco, mejorCuadricula, rectsCuadricula } from './geometria';
import { rectsMosaico } from './mosaico';
import { disponerLibre } from './libre';

/**
 * Disposición de cada estilo (Picasa): Cuadrícula, Mosaico, Marco de mosaico (la principal al centro y las demás en
 * un anillo alrededor), Pila de imágenes (polaroids giradas) y Hoja de contacto (miniaturas con su pie y encabezado).
 * `k` = píxeles del lienzo por punto de diseño (los espaciados se ven igual en la vista previa y en la lámina final).
 */
export interface Entrada { ids: number[]; ars: number[]; W: number; H: number; k: number; r: Receta; lineas: number }
const normal = (ids: number[], ars: number[], rects: Rect[], cubrir: boolean, orden?: number[]): Item[] =>
  (orden ?? ids.map((_, i) => i)).map((i, p) => ({ i, id: ids[i]!, n: p, tipo: 'normal', cubrir, f: marco(ars[i]!, rects[p]!, cubrir) }));

/** Marco de mosaico: la principal al centro y las demás repartidas en el anillo (arriba, abajo, izquierda, derecha). */
function rectsMarco(ars: number[], caja: Rect, gap: number): Rect[] {
  const n = ars.length;
  if (n === 1) return [caja];
  const resto = n - 1, lados = resto <= 2 ? 0 : resto <= 4 ? 1 : 2; // celdas por lado vertical
  const arriba = Math.ceil((resto - 2 * lados) / 2), abajo = resto - 2 * lados - arriba;
  const bandaH = caja.h * (resto > 6 ? 0.22 : 0.26), bandaW = lados ? caja.w * 0.2 : 0;
  const filas = (k: number, y: number): Rect[] => Array.from({ length: k }, (_, i) => { const w = (caja.w - gap * (k - 1)) / k; return { x: caja.x + i * (w + gap), y, w, h: bandaH }; });
  const cols = (x: number): Rect[] => Array.from({ length: lados }, (_, i) => { const y0 = caja.y + bandaH + gap, alto = caja.h - 2 * (bandaH + gap), h = (alto - gap * (lados - 1)) / lados; return { x, y: y0 + i * (h + gap), w: bandaW, h }; });
  const centro: Rect = { x: caja.x + (lados ? bandaW + gap : 0), y: caja.y + (arriba ? bandaH + gap : 0), w: caja.w - (lados ? 2 * (bandaW + gap) : 0), h: caja.h - (arriba ? bandaH + gap : 0) - (abajo ? bandaH + gap : 0) };
  return [centro, ...filas(arriba, caja.y), ...cols(caja.x), ...cols(caja.x + caja.w - bandaW), ...filas(abajo, caja.y + caja.h - bandaH)].slice(0, n);
}

function pila(e: Entrada): Disposicion {
  const { ids, ars, W, H, k, r } = e, n = ids.length, m = Math.max(24 * k, r.margen * k * 1.5), gap = Math.max(r.espaciado, 10) * k;
  const g = mejorCuadricula(ars, W - 2 * m, H - 2 * m, gap), rnd = azar(r.semilla || ids.reduce((s, id) => (s * 31 + id) % 233280, 42));
  const items: Item[] = ids.map((id, i) => {
    const row = Math.floor(i / g.cols), enFila = Math.min(g.cols, n - row * g.cols), col = i - row * g.cols;
    const cx = m + ((g.cols - enFila) * (g.cw + gap)) / 2 + col * (g.cw + gap) + g.cw / 2 + (rnd() - 0.5) * g.cw * 0.12;
    const cy = m + row * (g.ch + gap) + g.ch / 2 + (rnd() - 0.5) * g.ch * 0.12, ang = ((rnd() - 0.5) * 13 * Math.PI) / 180;
    const borde = Math.max(7 * k, Math.min(g.cw, g.ch) * 0.035), pie = borde * 3.2, c = contener(ars[i]!, g.cw * 1.1 - borde * 2, g.ch * 1.1 - borde - pie);
    const hw = c.w / 2 + borde, hh = (c.h + borde + pie) / 2, co = Math.abs(Math.cos(ang)), si = Math.abs(Math.sin(ang));
    const ex = hw * co + hh * si + 6 * k, ey = hw * si + hh * co + 6 * k; // que ninguna foto girada se salga de la hoja
    const px = Math.min(Math.max(cx, ex), W - ex), py = Math.min(Math.max(cy, ey), H - ey);
    return { i, id, n: i, tipo: 'polaroid', ang, marco: borde, pie, cubrir: true, f: { x: px - c.w / 2, y: py - hh + borde, w: c.w, h: c.h } };
  });
  const pos = (id: number) => r.pilaOrden.indexOf(id);
  items.sort((a, b) => pos(a.id) - pos(b.id) || a.i - b.i); // un clic trae una foto al frente
  return { items };
}

function contacto(e: Entrada, caja: Rect): Disposicion {
  const { ids, ars, k, r, lineas } = e, hH = r.contacto.encabezado ? Math.round(caja.h * 0.055) : 0;
  const zona = { x: caja.x, y: caja.y + (hH ? hH + 10 * k : 0), w: caja.w, h: caja.h - (hH ? hH + 10 * k : 0) };
  const pieH = lineas ? Math.max(22 * k, Math.min(40 * k, zona.h * 0.04)) * (lineas > 1 ? 1.7 : 1) : 0, g2 = Math.max(r.espaciado * k, 12 * k);
  const g = mejorCuadricula(ars, zona.w, zona.h, g2, pieH), cubrir = r.ajuste === 'rellenar';
  return { encabezado: hH ? { x: caja.x, y: caja.y, w: caja.w, h: hH } : undefined, pieH,
    items: ids.map((id, i) => { const row = Math.floor(i / g.cols), col = i % g.cols, celda = { x: zona.x + col * (g.cw + g2), y: zona.y + row * (g.ch + pieH + g2), w: g.cw, h: g.ch };
      return { i, id, n: i, tipo: 'contacto', celda, cubrir, f: marco(ars[i]!, celda, cubrir) }; }) };
}

export function disponer(e: Entrada): Disposicion {
  const { ids, ars, W, H, k, r } = e, gap = r.espaciado * k, m = r.margen * k, cubrir = r.ajuste === 'rellenar';
  const caja = { x: m, y: m, w: Math.max(10, W - 2 * m), h: Math.max(10, H - 2 * m) };
  if (!ids.length) return { items: [] };
  switch (r.estilo) {
    case 'mosaico': {
      const orden = ids.map((_, i) => i);
      if (r.semilla && ids.length > 2) { const rnd = azar(r.semilla), resto = orden.slice(1); for (let i = resto.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [resto[i], resto[j]] = [resto[j]!, resto[i]!]; } orden.splice(1, resto.length, ...resto); }
      return { items: normal(ids, ars, rectsMosaico(orden.map((i) => ars[i]!), caja, gap, cubrir, r.esquina), cubrir, orden) };
    }
    case 'marco': return { items: normal(ids, ars, rectsMarco(ars, caja, gap), cubrir) };
    case 'pila': return pila(e);
    case 'contacto': return contacto(e, caja);
    case 'libre': return disponerLibre(r, ids, ars, W, H);
    default: return { items: normal(ids, ars, rectsCuadricula(ars, caja, gap, cubrir), cubrir) };
  }
}

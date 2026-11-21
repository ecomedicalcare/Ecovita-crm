import type { Esquina, Rect } from './tipos';
import { particion } from './geometria';

/**
 * Mosaico estilo Picasa con un ÁRBOL DE CORTES (guillotina binaria): cada imagen es una hoja; dos ramas se unen en
 * horizontal (a = a1 + a2, misma altura) o en vertical (1/a = 1/a1 + 1/a2, mismo ancho). Así cada imagen ocupa un
 * recuadro con SU proporción y las tiras quedan proporcionales y sin huecos (corrige el mosaico de 7 del CRM, que
 * estiraba los espacios). La primera es la grande en la esquina elegida; las demás forman una tira (1 a 3 filas) y
 * una columna (1 a 3 columnas) alrededor. Se prueban todos los repartos y gana el que mejor llena la hoja, con las
 * pequeñas parejas entre sí y la grande destacada (≥ 1,8 × la mayor de las otras).
 */
type Nodo = { i: number } | { d: 'h' | 'v'; a: Nodo; b: Nodo };
const arN = (n: Nodo, ars: number[]): number => ('i' in n ? ars[n.i]! : n.d === 'h' ? arN(n.a, ars) + arN(n.b, ars) : 1 / (1 / arN(n.a, ars) + 1 / arN(n.b, ars)));
const unir = (d: 'h' | 'v', l: Nodo[]): Nodo => l.reduce((x, y) => ({ d, a: x, b: y }));
/** Bloque de imágenes en filas (d = 'h' por fila, filas apiladas) o en columnas. */
const bloque = (ids: number[], ars: number[], k: number, d: 'h' | 'v'): Nodo => {
  const a = ids.map((i) => (d === 'h' ? ars[i]! : 1 / ars[i]!));
  const grupos = particion(a, Math.min(k, ids.length)).map((g) => unir(d, g.map((j) => ({ i: ids[j]! }))));
  return unir(d === 'h' ? 'v' : 'h', grupos);
};

/** Coloca el árbol en un recuadro, repartiendo el espacio según las proporciones y dejando `gap` entre ramas. */
function colocar(n: Nodo, r: Rect, gap: number, ars: number[], out: Rect[]) {
  if ('i' in n) { out[n.i] = r; return; }
  const a = arN(n.a, ars), b = arN(n.b, ars);
  if (n.d === 'h') { const wa = ((r.w - gap) * a) / (a + b); colocar(n.a, { ...r, w: wa }, gap, ars, out); colocar(n.b, { ...r, x: r.x + wa + gap, w: r.w - gap - wa }, gap, ars, out); }
  else { const ha = ((r.h - gap) * (1 / a)) / (1 / a + 1 / b); colocar(n.a, { ...r, h: ha }, gap, ars, out); colocar(n.b, { ...r, y: r.y + ha + gap, h: r.h - gap - ha }, gap, ars, out); }
}

/** Candidatos: la grande abajo a la izquierda con la tira arriba y la columna a la derecha (en sus dos formas de corte). */
function candidatos(n: number, ars: number[]): Nodo[] {
  const P: Nodo = { i: 0 }, resto = Array.from({ length: n - 1 }, (_, i) => i + 1), out: Nodo[] = [];
  if (n === 1) return [P];
  for (let t = 0; t <= resto.length; t++) {
    const arriba = resto.slice(0, t), lado = resto.slice(t);
    const filasA = Array.from({ length: Math.min(3, arriba.length || 1) }, (_, i) => i + 1), colsL = Array.from({ length: Math.min(3, lado.length || 1) }, (_, i) => i + 1);
    for (const fa of filasA) for (const cl of colsL) {
      const T = arriba.length ? bloque(arriba, ars, fa, 'h') : null, C = lado.length ? bloque(lado, ars, cl, 'v') : null;
      if (T && C) { out.push({ d: 'v', a: T, b: { d: 'h', a: P, b: C } }); out.push({ d: 'h', a: { d: 'v', a: T, b: P }, b: C }); }
      else if (T) out.push({ d: 'v', a: T, b: P });
      else if (C) out.push({ d: 'h', a: P, b: C });
    }
  }
  return out;
}

export function rectsMosaico(ars: number[], caja: Rect, gap: number, cubrir: boolean, esquina: Esquina): Rect[] {
  const n = ars.length;
  if (!n) return [];
  const objetivo = caja.w / caja.h;
  let mejor: { p: number; rects: Rect[] } | null = null;
  for (const t of candidatos(n, ars)) {
    const a = arN(t, ars);
    // Completa: el árbol entra entero (centrado); Rellenar: llena la caja (cada imagen se recorta lo mismo)
    const w = cubrir ? caja.w : Math.min(caja.w, caja.h * a), h = cubrir ? caja.h : w / a;
    const r = { x: caja.x + (caja.w - w) / 2, y: caja.y + (caja.h - h) / 2, w, h }, rects: Rect[] = new Array(n);
    colocar(t, r, gap, ars, rects);
    const areas = rects.map((x) => x.w * x.h), otras = areas.slice(1), may = otras.length ? Math.max(...otras) : 0, men = otras.length ? Math.min(...otras) : 1;
    const desvio = Math.abs(Math.log(a / objetivo)), destaca = may ? areas[0]! / may : 9;
    const p = -5 * desvio - (otras.length > 1 ? 0.35 * Math.log(may / Math.max(men, 1e-6)) : 0) - (destaca < 1.6 ? 100 + 2 * (1.6 - destaca) : 0) - (destaca > 10 ? Math.log(destaca / 10) : 0);
    if (!mejor || p > mejor.p) mejor = { p, rects };
  }
  const R = mejor!.rects;
  // Otras esquinas: se refleja la DISPOSICIÓN dentro de la caja (nunca la imagen)
  const ex = esquina === 'bd' || esquina === 'ad', ey = esquina === 'ai' || esquina === 'ad';
  return R.map((r) => ({ ...r, x: ex ? caja.x + caja.x + caja.w - r.x - r.w : r.x, y: ey ? caja.y + caja.y + caja.h - r.y - r.h : r.y }));
}

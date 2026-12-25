import { siglaMapa, type DatosMapa, type LadoMapa } from '@ecovita/shared';
import type { Punto } from './dibujo-mi';
import { transformDe, trazosDe, type FiguraMapa } from './figuras';
import { tipoMarca } from './marcas';

/**
 * Carlos (23-dic-2026): el dibujo nombra cada vaso afectado con su sigla (VFC, VSM, AFS…) y traza ondulada la vena con
 * várices. Lo comparten la pantalla y la hoja impresa. Los rótulos van en coordenadas de la figura completa (no dentro
 * del espejo del lado, que los invertiría), en columna cuando la figura deja un hueco (entre las piernas) y si no al lado
 * del vaso, hacia afuera; nunca se pisan entre sí.
 */
export interface Rotulo { t: string; x: number; y: number; ax: number; ay: number; anchor: 'start' | 'end'; guia: boolean }

const ALTO = 14;

/** Un punto del lado llevado a la figura completa (la transformación es «translate(x,y)» y quizá «scale(-1,1)»). */
export function puntoAbs(f: FiguraMapa, l: LadoMapa, [x, y]: Punto): Punto {
  const m = /translate\((-?[\d.]+),\s*(-?[\d.]+)\)/.exec(transformDe(f, l));
  if (!m) return [x, y];
  const espejo = /scale\(-1,\s*1\)/.test(transformDe(f, l));
  return [Number(m[1]) + (espejo ? -x : x), Number(m[2]) + y];
}

/** El punto que queda a mitad del recorrido del trazo. */
function mitad(p: readonly Punto[]): Punto {
  const tramos = p.slice(1).map((b, i) => Math.hypot(b[0] - p[i]![0], b[1] - p[i]![1]));
  let falta = tramos.reduce((s, x) => s + x, 0) / 2;
  for (let i = 0; i < tramos.length; i++) {
    const a = p[i]!, b = p[i + 1]!, t = tramos[i]!;
    if (falta <= t) { const k = t ? falta / t : 0; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
    falta -= t;
  }
  return p[0] ?? [0, 0];
}

/** Los rótulos de los vasos con hallazgo; un vaso con varios tramos marcados se nombra una vez por lado. */
export function rotulosMapa(f: FiguraMapa, d: DatosMapa): Rotulo[] {
  const cx = f.vb[0] / 2, vistos = new Set<string>(), xs: Rotulo[] = [];
  for (const h of d.hallazgos) {
    const t = siglaMapa(h.seg), tipo = tipoMarca(h);
    if (!t || (!tipo && !h.tortuosa)) continue;
    const local = tipo === 'perforante' ? f.perforante?.(h.altura_cm) : (() => { const tr = trazosDe(f, h.lado)[h.seg]; return tr ? mitad(tr.p) : undefined; })();
    if (!local || (tipo !== 'perforante' && vistos.has(`${t}|${h.lado}`))) continue;
    vistos.add(`${t}|${h.lado}`);
    const [ax, ay] = puntoAbs(f, h.lado, local), izq = ax < cx, col = f.rotulos?.[izq ? 'D' : 'I'];
    xs.push(col != null
      ? { t, x: col, y: ay, ax, ay, anchor: izq ? 'start' : 'end', guia: true }
      : { t, x: ax + (izq ? -9 : 9), y: ay, ax, ay, anchor: izq ? 'end' : 'start', guia: false });
  }
  // que no se pisen: en cada columna, de arriba abajo, cada uno al menos un renglón debajo del anterior
  for (const lado of ['start', 'end'] as const) {
    let ult = -Infinity;
    for (const r of xs.filter((x) => x.anchor === lado).sort((a, b) => a.y - b.y)) { r.y = Math.max(r.y, ult + ALTO); ult = r.y; }
  }
  return xs;
}

/** El trazo de una vena tortuosa: el mismo recorrido, ondulado a los lados (para el atributo `d`). */
export function rutaTortuosa(p: readonly Punto[], amp = 2.6, onda = 16): string {
  const out: string[] = [];
  let s = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const [x0, y0] = p[i]!, [x1, y1] = p[i + 1]!, largo = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / largo, ny = (x1 - x0) / largo;
    for (let k = 0; k < largo; k += 2) {
      const w = amp * Math.sin((2 * Math.PI * (s + k)) / onda);
      out.push(`${(x0 + ((x1 - x0) * k) / largo + nx * w).toFixed(1)},${(y0 + ((y1 - y0) * k) / largo + ny * w).toFixed(1)}`);
    }
    s += largo;
  }
  const [xf, yf] = p[p.length - 1] ?? [0, 0];
  out.push(`${xf},${yf}`);
  return `M${out.join(' L')}`;
}

/** ¿Este vaso de este lado va ondulado? */
export const esTortuosa = (d: DatosMapa, seg: string, l: LadoMapa) => d.hallazgos.some((h) => h.seg === seg && h.lado === l && h.tortuosa);

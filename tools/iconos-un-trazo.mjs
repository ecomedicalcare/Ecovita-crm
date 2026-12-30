#!/usr/bin/env node
// Junta las piezas de cada ícono del diccionario del kit en el menor número de <path>, sin cambiar cómo se ve: menos
// elementos SVG = menos recálculo de estilos al cambiar de tema, abrir el menú o pintar listas largas.
//   node tools/iconos-un-trazo.mjs [--distancia 3]  → reescribe apps/web/src/kit/iconos/diccionario.json
// Solo se juntan piezas que no se tocan: donde dos trazos se cruzan o se acercan, Chrome dibuja distinto un path
// único (el cruce de la «x» sale más claro) que dos paths encimados. La distancia mínima entre piezas (en unidades
// del viewBox de 24, trazo de 2) se mide en Chromium con getPointAtLength. Circle, ellipse, rect, line, polyline y
// polygon pasan a datos de trazo; los puntos con relleno (fill) van aparte. Es idempotente.
// Comprobado píxel a píxel (30-dic-2026, 438 íconos a 16 y 24 px, 1× y 2×): las diferencias que quedan son de
// suavizado en 1 o 2 píxeles, sin cambio a la vista. Con distancia 0 el cruce de la «x» salía más claro.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const RUTA = new URL('../apps/web/src/kit/iconos/diccionario.json', import.meta.url);
const NUM = /[+-]?(?:\d*\.\d+|\d+\.?)(?:e[+-]?\d+)?/gi;
const n = (v) => +(Math.round(+v * 1000) / 1000); // redondeo estable sin ceros sobrantes
const f = (...xs) => xs.map((x) => String(n(x))).join(' ');

function atributos(txt) {
  const a = {};
  for (const [, k, v] of txt.matchAll(/([\w-]+)="([^"]*)"/g)) a[k] = v;
  return a;
}

/** Un path que empieza con «m» (relativo) se vuelve absoluto para poder pegarlo detrás de otro. */
function dAbsolutoAlInicio(d) {
  const t = d.trim();
  if (t[0] !== 'm') return t;
  const resto = t.slice(1);
  const siguiente = resto.search(/[a-df-z]/i); // la «e» de los exponentes no es comando
  const nums = (siguiente < 0 ? resto : resto.slice(0, siguiente)).match(NUM) ?? [];
  const cola = siguiente < 0 ? '' : resto.slice(siguiente);
  const [x, y, ...mas] = nums;
  return `M${f(x, y)}${mas.length ? `l${mas.join(' ')}` : ''}${cola}`;
}

function aTrazo(tag, a) {
  switch (tag) {
    case 'path':
      return dAbsolutoAlInicio(a.d);
    case 'line':
      return `M${f(a.x1 ?? 0, a.y1 ?? 0)}L${f(a.x2 ?? 0, a.y2 ?? 0)}`;
    case 'polyline':
    case 'polygon': {
      const p = a.points.match(NUM);
      return `M${f(p[0], p[1])}L${p.slice(2).map(n).join(' ')}${tag === 'polygon' ? 'z' : ''}`;
    }
    case 'circle':
    case 'ellipse': {
      const rx = +(a.rx ?? a.r), ry = +(a.ry ?? a.r), cx = +(a.cx ?? 0), cy = +(a.cy ?? 0);
      return `M${f(cx - rx, cy)}a${f(rx, ry)} 0 1 0 ${n(2 * rx)} 0a${f(rx, ry)} 0 1 0 ${n(-2 * rx)} 0z`;
    }
    case 'rect': {
      const x = +(a.x ?? 0), y = +(a.y ?? 0), w = +a.width, h = +a.height;
      let rx = a.rx != null ? +a.rx : a.ry != null ? +a.ry : 0;
      let ry = a.ry != null ? +a.ry : rx;
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!rx || !ry) return `M${f(x, y)}h${n(w)}v${n(h)}h${n(-w)}z`;
      const arco = (dx, dy) => `a${f(rx, ry)} 0 0 1 ${f(dx, dy)}`;
      return `M${f(x + rx, y)}h${n(w - 2 * rx)}${arco(rx, ry)}v${n(h - 2 * ry)}${arco(-rx, ry)}h${n(-(w - 2 * rx))}${arco(-rx, -ry)}v${n(-(h - 2 * ry))}${arco(rx, -ry)}z`;
    }
    default:
      throw new Error(`Elemento SVG no soportado: <${tag}>`);
  }
}

const GEOMETRIA = new Set(['d', 'x', 'y', 'width', 'height', 'rx', 'ry', 'r', 'cx', 'cy', 'x1', 'y1', 'x2', 'y2', 'points']);

/** Piezas del ícono: { d, extra } con extra = atributos que no son geometría (p. ej. fill="currentColor"). */
export function piezas(interior) {
  const out = [];
  for (const [orig, tag, txt] of interior.matchAll(/<(\w+)([^>]*?)\/?>/g)) {
    const a = atributos(txt);
    const extra = Object.entries(a).filter(([k]) => !GEOMETRIA.has(k)).sort().map(([k, v]) => ` ${k}="${v}"`).join('');
    out.push({ d: aTrazo(tag, a), extra, orig }); // un path original no se parte: sus subtrazos ya se dibujan juntos
  }
  return out;
}

const argD = process.argv.indexOf('--distancia');
const DIST = argD > 0 ? +process.argv[argD + 1] : 3;
const dic = JSON.parse(readFileSync(RUTA, 'utf8'));
const elementos = (s) => (s.match(/<\w+/g) ?? []).length;
const antes = Object.values(dic.iconos).reduce((t, s) => t + elementos(s), 0);
const todas = Object.fromEntries(Object.entries(dic.iconos).map(([k, s]) => [k, piezas(s)]));

const nav = await chromium.launch();
const pg = await nav.newPage();
await pg.setContent('<svg id="s" viewBox="0 0 24 24"></svg>');
const grupos = await pg.evaluate(({ todas, DIST }) => {
  const svg = document.getElementById('s');
  const puntos = (d) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d); svg.appendChild(p);
    const L = p.getTotalLength(), n = Math.max(2, Math.ceil(L / 0.2)), pts = [];
    for (let i = 0; i <= n; i++) { const q = p.getPointAtLength((L * i) / n); pts.push([q.x, q.y]); }
    p.remove(); return pts;
  };
  const lejos = (A, B) => A.every(([x, y]) => B.every(([u, v]) => (x - u) ** 2 + (y - v) ** 2 >= DIST * DIST));
  const res = {};
  for (const [k, ps] of Object.entries(todas)) {
    const gs = []; // { extra, ds: [], pts: [[…]] }
    for (const { d, extra, orig } of ps) {
      const pts = puntos(d);
      const g = gs.find((g) => g.extra === extra && g.pts.every((q) => lejos(pts, q)));
      if (g) { g.ds.push(d); g.pts.push(pts); } else gs.push({ extra, ds: [d], pts: [pts], orig });
    }
    // Una pieza que queda sola se deja como venía (un <circle> se dibuja un pelo distinto que su arco).
    res[k] = gs.map((g) => (g.ds.length === 1 ? g.orig : `<path d="${g.ds.join('')}"${g.extra}/>`)).join('');
  }
  return res;
}, { todas, DIST });
await nav.close();

dic.iconos = grupos;
const despues = Object.values(dic.iconos).reduce((t, s) => t + elementos(s), 0);
writeFileSync(RUTA, JSON.stringify(dic) + '\n');
console.log(`✓ ${Object.keys(dic.iconos).length} íconos: ${antes} → ${despues} elementos SVG (distancia ${DIST})`);

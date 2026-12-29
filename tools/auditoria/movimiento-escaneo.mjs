// Escaneo del movimiento de apps/web/src (docs/plan-auditoria-estilo-movimiento.md, ronda mov-0).
// Solo lee archivos. Encuentra cada efecto (keyframes, animation, transition y clases de Tailwind) con su archivo, línea,
// duración, curva, propiedad, si es infinito, si respeta el movimiento apagado y a qué dueño pertenece (kit, marco, módulo).
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { SRC, archivos } from './css-escaneo.mjs';

/** Hojas de estilos/ que son del kit (lo demás de estilos/tokens-<módulo>*.css es del módulo). */
const ESTILOS_KIT = /^estilos\/(tokens|tokens-(linea|kit-piezas|paletas|identidad|campos|graficas|referencia)|quill|referencia)\.css$/;

/** Dueño de un archivo: «kit», «marco» o «modulo:<clave>». */
export function dueno(rel) {
  let m = rel.match(/^modulos\/([^/]+)\//);
  if (m) return `modulo:${m[1]}`;
  if (ESTILOS_KIT.test(rel)) return 'kit';
  m = rel.match(/^estilos\/tokens-([a-z]+)/);
  if (m) return m[1] === 'eco' ? 'marco' : `modulo:${m[1]}`;
  if (/^kit\/estilos\/modulos\/([^/.]+)/.test(rel)) return `modulo:${rel.match(/^kit\/estilos\/modulos\/([^/.]+)/)[1]}`;
  if (/^(kit|components)\//.test(rel)) return 'kit';
  return 'marco';
}

const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
const lineaDe = (txt, i) => txt.slice(0, i).split('\n').length;
const ms = (v) => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000);

/** Tiempos literales (no var()) de un valor de animation/transition. */
function tiempos(valor) {
  const limpio = valor.replace(/var\([^)]*\)/g, ' ').replace(/cubic-bezier\([^)]*\)/g, ' ');
  return [...limpio.matchAll(/(?<![\w-])(\d*\.?\d+)(ms|s)(?![\w-])/g)].map((m) => ms(m[1] + m[2]));
}
const CURVA = /cubic-bezier\([^)]*\)|\b(ease-in-out|ease-in|ease-out|ease|linear|steps\([^)]*\))\b/g;
const LAYOUT = /(^|[\s,])(width|height|top|left|right|bottom|margin[\w-]*|padding[\w-]*|max-height|min-height|inset)\b/;

/** Lee una hoja CSS y devuelve sus efectos. */
function escanearCss(ruta) {
  const rel = relative(SRC, ruta);
  const txt = sinComentarios(readFileSync(ruta, 'utf8'));
  const guarda = /data-motion|prefers-reduced-motion/.test(txt);
  const efectos = [];
  for (const m of txt.matchAll(/@keyframes\s+([\w-]+)/g))
    efectos.push({ tipo: 'keyframes', nombre: m[1], linea: lineaDe(txt, m.index) });
  // Declaraciones normales y arbitrarias de Tailwind dentro de @apply: [animation:…] o [transition:…]
  const DECL = /(?<![\w-])(animation|transition)(?:-duration)?\s*:\s*([^;}]+)|\[(animation|transition):([^\]]+)\]/g;
  for (const m of txt.matchAll(DECL)) {
    const prop = m[1] || m[3];
    const valor = (m[2] || m[4]).replace(/_/g, ' ').trim();
    if (/^(none|inherit|initial|unset)\b/.test(valor) && !/,/.test(valor)) continue;
    efectos.push({
      tipo: prop,
      linea: lineaDe(txt, m.index),
      valor: valor.slice(0, 120),
      tiempos: tiempos(valor),
      conToken: /var\(--ck-dur|var\(--ck-ease|var\(--ease/.test(valor),
      curvas: [...valor.matchAll(CURVA)].map((c) => c[0]),
      infinito: /\binfinite\b/.test(valor),
      todo: prop === 'transition' && /(^|[\s,])all\b/.test(valor),
      layout: prop === 'transition' && LAYOUT.test(valor),
    });
  }
  // Clases de Tailwind usadas dentro de @apply
  for (const m of txt.matchAll(/@apply([^;]+);/g)) efectos.push(...clasesTw(m[1], lineaDe(txt, m.index)));
  return { rel, dueno: dueno(rel), clase: 'css', guarda, efectos };
}

/** Clases de Tailwind de movimiento dentro de un texto. */
function clasesTw(texto, linea) {
  const out = [];
  for (const m of texto.matchAll(/(?<![\w-])(?:[\w-]+:)*(duration-(\d+)|transition-all|animate-([\w-]+)|delay-(\d+)|ease-(in-out|in|out|linear))(?![\w-])/g)) {
    if (m[1].startsWith('duration-')) out.push({ tipo: 'tw-duracion', linea, valor: m[1], tiempos: [Number(m[2])] });
    else if (m[1] === 'transition-all') out.push({ tipo: 'tw-transition-all', linea, valor: m[1], todo: true });
    else if (m[3] && m[3] !== 'none') out.push({ tipo: 'tw-animate', linea, valor: m[1], nombre: m[3] });
    else if (m[4]) out.push({ tipo: 'tw-delay', linea, valor: m[1], tiempos: [Number(m[4])] });
    else if (m[5]) out.push({ tipo: 'tw-curva', linea, valor: m[1] });
  }
  return out;
}

/** Lee un .ts/.tsx y devuelve sus efectos (clases de Tailwind, Web Animations y estilos en línea). */
function escanearCodigo(ruta) {
  const rel = relative(SRC, ruta);
  const txt = readFileSync(ruta, 'utf8');
  const guarda = /sinMovimiento|data-motion|prefers-reduced-motion|reducedMotion|usarMovimiento|calma\(\)|C\.reduce\b/.test(txt);
  const efectos = [];
  txt.split('\n').forEach((l, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
    efectos.push(...clasesTw(l, i + 1));
    for (const m of l.matchAll(/\.animate\(\s*[\[{]/g))
      efectos.push({ tipo: 'waapi', linea: i + 1, valor: l.trim().slice(0, 120), tiempos: [...l.matchAll(/duration:\s*(\d+)/g)].map((d) => Number(d[1])) });
    for (const m of l.matchAll(/(?<![\w-])(transition|animation)\s*:\s*['`]([^'`]+)['`]/g))
      efectos.push({ tipo: `${m[1]}-en-linea`, linea: i + 1, valor: m[2].slice(0, 120), tiempos: tiempos(m[2]), infinito: /infinite/.test(m[2]), todo: /(^|\s)all\b/.test(m[2]) });
  });
  return { rel, dueno: dueno(rel), clase: 'codigo', guarda, efectos };
}

/** Todos los archivos con al menos un efecto. */
export function escanear() {
  const css = archivos(SRC, /\.css$/).map(escanearCss);
  const cod = archivos(SRC, /\.tsx?$/).filter((r) => !/\.(test|spec)\.tsx?$/.test(r)).map(escanearCodigo);
  return [...css, ...cod].filter((a) => a.efectos.length);
}

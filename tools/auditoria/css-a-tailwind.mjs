#!/usr/bin/env node
/**
 * Pasa las declaraciones de una hoja vieja a utilidades de Tailwind con @apply, EN SU LUGAR (mismo selector, mismo orden
 * en la hoja y en la capa), para que nada cambie a la vista (hilo «Pasar el CSS viejo a Tailwind», 28-dic-2026).
 *
 *   node tools/auditoria/css-a-tailwind.mjs apps/web/src/kit/estilos/03-ck-base.css [--escribir]
 *
 * Reglas del cambio:
 * - Un token del kit se escribe con su utilidad (var(--ck-card) → bg-card, var(--ck-text) → text-foreground…) y lo que
 *   Tailwind ya nombra igual va con su nombre (flex, items-center, font-bold, uppercase…).
 * - Un valor que no cae en la escala queda EXACTO entre corchetes (gap-[.55rem]): la letra base es la de Personalizar y
 *   redondearlo movería píxeles. `css-viejo-medir` cuenta esos corchetes para normalizarlos después, pieza por pieza.
 * - line-height, letter-spacing, font-weight y border van como propiedad exacta ([line-height:1.2]): sus utilidades
 *   ponen variables (--tw-leading…) que el tamaño de letra de Tailwind del mismo elemento lee, y lo cambiarían.
 * - start/end de align-items van exactos: items-start de Tailwind es flex-start, que no es lo mismo en una rejilla.
 * - Se deja como está una regla que mezcla una propiedad corta con su larga (padding y padding-left…), porque dentro de
 *   @apply el orden lo pone Tailwind; también las variables (--x), @keyframes, @font-face y lo que usa url( o «;».
 */
import { readFileSync, writeFileSync } from 'node:fs';
import postcss from 'postcss';

const [archivo, ...banderas] = process.argv.slice(2);
if (!archivo) {
  console.error('Uso: css-a-tailwind.mjs hoja.css [--escribir]');
  process.exit(2);
}

const TOKENS_COLOR = {
  'var(--ck-text)': 'foreground',
  'var(--ck-muted)': 'muted-foreground',
  'var(--ck-acc)': 'marca',
  'var(--ck-card)': 'card',
  'var(--ck-soft)': 'muted',
  'var(--ck-line)': 'border',
  'var(--ck-danger)': 'destructive',
  'var(--ck-ok)': 'ok',
  'var(--ck-warn)': 'aviso',
  'var(--ck-info)': 'info',
  'var(--ck-bg)': 'background',
  transparent: 'transparent',
  currentColor: 'current',
  inherit: 'inherit',
};
const ALINEA = {
  'flex-start': 'start',
  'flex-end': 'end',
  center: 'center',
  baseline: 'baseline',
  stretch: 'stretch',
  'space-between': 'between',
  'space-around': 'around',
  'space-evenly': 'evenly',
};
const DISPLAY = {
  flex: 'flex',
  grid: 'grid',
  block: 'block',
  'inline-flex': 'inline-flex',
  'inline-block': 'inline-block',
  'inline-grid': 'inline-grid',
  inline: 'inline',
  none: 'hidden',
  contents: 'contents',
  'list-item': 'list-item',
  table: 'table',
  'table-cell': 'table-cell',
  'table-row': 'table-row',
  'flow-root': 'flow-root',
};
const SIMPLE = {
  position: (v) => ['static', 'relative', 'absolute', 'fixed', 'sticky'].includes(v) && v,
  display: (v) => DISPLAY[v],
  'flex-direction': (v) =>
    ({ column: 'flex-col', row: 'flex-row', 'column-reverse': 'flex-col-reverse', 'row-reverse': 'flex-row-reverse' })[
      v
    ],
  'flex-wrap': (v) => ({ wrap: 'flex-wrap', nowrap: 'flex-nowrap', 'wrap-reverse': 'flex-wrap-reverse' })[v],
  'align-items': (v) => ALINEA[v] && `items-${ALINEA[v]}`,
  'align-self': (v) => (ALINEA[v] || v === 'auto') && `self-${ALINEA[v] ?? 'auto'}`,
  'align-content': (v) => ALINEA[v] && `content-${ALINEA[v]}`,
  'justify-content': (v) => ALINEA[v] && `justify-${ALINEA[v]}`,
  'justify-items': (v) => ALINEA[v] && `justify-items-${ALINEA[v]}`,
  'justify-self': (v) => (ALINEA[v] || v === 'auto') && `justify-self-${ALINEA[v] ?? 'auto'}`,
  'place-items': (v) => ALINEA[v] && `place-items-${ALINEA[v]}`,
  'place-content': (v) => ALINEA[v] && `place-content-${ALINEA[v]}`,
  'text-align': (v) => ['left', 'center', 'right', 'justify', 'start', 'end'].includes(v) && `text-${v}`,
  'text-transform': (v) =>
    ({ uppercase: 'uppercase', lowercase: 'lowercase', capitalize: 'capitalize', none: 'normal-case' })[v],
  'white-space': (v) =>
    ({
      nowrap: 'whitespace-nowrap',
      normal: 'whitespace-normal',
      pre: 'whitespace-pre',
      'pre-wrap': 'whitespace-pre-wrap',
      'pre-line': 'whitespace-pre-line',
    })[v],
  'font-style': (v) => ({ italic: 'italic', normal: 'not-italic' })[v],
  'font-variant-numeric': (v) => ({ 'tabular-nums': 'tabular-nums', normal: 'normal-nums' })[v],
  cursor: (v) => /^[a-z-]+$/.test(v) && `cursor-${v}`,
  'pointer-events': (v) => ({ none: 'pointer-events-none', auto: 'pointer-events-auto' })[v],
  'user-select': (v) => ({ none: 'select-none', text: 'select-text', all: 'select-all', auto: 'select-auto' })[v],
  overflow: (v) => ['hidden', 'auto', 'visible', 'scroll', 'clip'].includes(v) && `overflow-${v}`,
  'overflow-x': (v) => ['hidden', 'auto', 'visible', 'scroll', 'clip'].includes(v) && `overflow-x-${v}`,
  'overflow-y': (v) => ['hidden', 'auto', 'visible', 'scroll', 'clip'].includes(v) && `overflow-y-${v}`,
  visibility: (v) => ({ hidden: 'invisible', visible: 'visible' })[v],
  isolation: (v) => v === 'isolate' && 'isolate',
  'box-sizing': (v) => ({ 'border-box': 'box-border', 'content-box': 'box-content' })[v],
  'text-overflow': (v) => v === 'ellipsis' && 'text-ellipsis',
  'list-style': (v) => v === 'none' && 'list-none',
  'text-decoration': (v) => v === 'none' && 'no-underline',
  flex: (v) => ({ 1: 'flex-1', none: 'flex-none', auto: 'flex-auto', '1 1 0%': 'flex-1' })[v],
  'flex-shrink': (v) => ({ 0: 'shrink-0', 1: 'shrink' })[v],
  'flex-grow': (v) => ({ 0: 'grow-0', 1: 'grow' })[v],
  'object-fit': (v) => ['cover', 'contain', 'fill', 'none'].includes(v) && `object-${v}`,
  resize: (v) => ({ none: 'resize-none', vertical: 'resize-y', horizontal: 'resize-x', both: 'resize' })[v],
  'touch-action': (v) =>
    ({
      none: 'touch-none',
      manipulation: 'touch-manipulation',
      'pan-y': 'touch-pan-y',
      'pan-x': 'touch-pan-x',
      auto: 'touch-auto',
    })[v],
};
/** Con valor libre: prefijo de la utilidad (el valor va entre corchetes si no es 0). */
const LIBRE = {
  gap: 'gap',
  'row-gap': 'gap-y',
  'column-gap': 'gap-x',
  width: 'w',
  height: 'h',
  'min-width': 'min-w',
  'max-width': 'max-w',
  'min-height': 'min-h',
  'max-height': 'max-h',
  top: 'top',
  right: 'right',
  bottom: 'bottom',
  left: 'left',
  inset: 'inset',
  'z-index': 'z',
  opacity: 'opacity',
  'padding-top': 'pt',
  'padding-right': 'pr',
  'padding-bottom': 'pb',
  'padding-left': 'pl',
  'margin-top': 'mt',
  'margin-right': 'mr',
  'margin-bottom': 'mb',
  'margin-left': 'ml',
  'border-radius': 'rounded',
  'grid-template-columns': 'grid-cols',
  'grid-template-rows': 'grid-rows',
  'grid-column': 'col',
  'grid-row': 'row',
  order: 'order',
  'aspect-ratio': 'aspect',
  'flex-basis': 'basis',
  'outline-offset': 'outline-offset',
};
const CORTAS = {
  padding: /^padding-/,
  margin: /^margin-/,
  border: /^border-(?!.*radius)/,
  background: /^background-/,
  font: /^font-/,
  inset: /^(top|right|bottom|left)$/,
  flex: /^flex-/,
  overflow: /^overflow-/,
  transition: /^transition-/,
  animation: /^animation-/,
  grid: /^grid-/,
  outline: /^outline-(?!offset)/,
  'list-style': /^list-style-/,
  'border-radius': /^border-.*-radius$/,
  'text-decoration': /^text-decoration-/,
};

const corchete = (v) =>
  v
    .trim()
    .replace(/\s*,\s*/g, ',')
    .replace(/\s+/g, '_');
const seguro = (v) => !/url\(|theme\(|--[a-z-]+\(|;|\[|\]|\\|'|"/.test(v) && !v.includes('_');

/** Una declaración → una utilidad, o null si se deja como está. */
export function utilidad(prop, valor, importante) {
  const v = valor.trim(),
    b = importante ? '!' : '';
  if (!seguro(v)) return null;
  let u = SIMPLE[prop]?.(v) || null;
  if (!u && LIBRE[prop]) {
    const p = LIBRE[prop];
    u =
      v === '0' && /^(gap|gap-x|gap-y|top|right|bottom|left|inset|p[trbl]|m[trbl]|min-w|min-h|z|opacity|order)$/.test(p)
        ? `${p}-0`
        : v === '100%' && /^(w|h|max-w|max-h|min-w|min-h)$/.test(p)
          ? `${p}-full`
          : v === 'auto' && /^(w|h|m[trbl]|top|right|bottom|left|inset|z)$/.test(p)
            ? `${p}-auto`
            : v === 'none' && /^(max-w|max-h)$/.test(p)
              ? `${p}-none`
              : `${p}-[${corchete(v)}]`;
    if (p === 'opacity' && /^0?\.\d+$/.test(v)) u = `opacity-${Math.round(Number(v) * 100)}`;
  }
  if (
    !u &&
    (prop === 'color' ||
      prop === 'background-color' ||
      prop === 'border-color' ||
      prop === 'fill' ||
      prop === 'stroke' ||
      prop === 'outline-color')
  ) {
    const pre = {
      color: 'text',
      'background-color': 'bg',
      'border-color': 'border',
      fill: 'fill',
      stroke: 'stroke',
      'outline-color': 'outline',
    }[prop];
    u = TOKENS_COLOR[v] ? `${pre}-${TOKENS_COLOR[v]}` : `${pre}-[color:${corchete(v)}]`;
  }
  if (!u && prop === 'background' && TOKENS_COLOR[v] && !['inherit', 'currentColor'].includes(v))
    u = `bg-${TOKENS_COLOR[v]}`;
  if (!u && prop === 'font-size') u = `text-[length:${corchete(v)}]`;
  if (!u && (prop === 'padding' || prop === 'margin') && !v.includes(' '))
    u = `${prop[0]}${v === '0' ? '-0' : `-[${v}]`}`;
  if (!u && !prop.startsWith('-')) u = `[${prop}:${corchete(v)}]`;
  if (!u) u = `[${prop}:${corchete(v)}]`;
  return u + b;
}

export function convertir(css) {
  const raiz = postcss.parse(css);
  let pasadas = 0,
    dejadas = 0;
  const pasar = (regla) => {
    for (let p = regla.parent; p; p = p.parent)
      if (p.type === 'atrule' && /keyframes|font-face|theme|property/.test(p.name)) return;
    const decls = (regla.nodes ?? []).filter((n) => n.type === 'decl' && !n.prop.startsWith('--'));
    if (!decls.length) return;
    const props = decls.map((d) => d.prop);
    const mezcla = props.some((a) => CORTAS[a] && props.some((b) => b !== a && CORTAS[a].test(b)));
    const repetida = new Set(props).size !== props.length;
    if (mezcla || repetida) {
      dejadas += decls.length;
      return;
    }
    const us = decls.map((d) => utilidad(d.prop, d.value, d.important));
    if (us.some((u) => !u)) {
      dejadas += decls.length;
      return;
    }
    const apply = postcss.atRule({ name: 'apply', params: us.join(' ') });
    decls[0].before(apply);
    for (const d of decls) d.remove();
    pasadas += decls.length;
  };
  raiz.walkRules(pasar);
  // Las @utility de estilos/tokens-*.css llevan sus declaraciones sueltas dentro (sin selector)
  raiz.walkAtRules('utility', pasar);
  return { css: raiz.toString(), pasadas, dejadas };
}

if (process.argv[1]?.endsWith('css-a-tailwind.mjs')) {
  const r = convertir(readFileSync(archivo, 'utf8'));
  if (banderas.includes('--escribir')) writeFileSync(archivo, r.css);
  else process.stdout.write(r.css);
  console.error(
    `${archivo}: ${r.pasadas} declaraciones a @apply, ${r.dejadas} se quedan (mezclan corta y larga o no se pueden escribir).`,
  );
}

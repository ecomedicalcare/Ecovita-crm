// Escaneo del CSS de apps/web/src para el plan CSS propio (docs/plan-css-propio.md, ronda tw-0).
// Solo lee archivos; no cambia nada. Lo usa tools/auditoria/css-inventario.mjs.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';

export const RAIZ = new URL('../..', import.meta.url).pathname;
export const SRC = join(RAIZ, 'apps/web/src');

const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const IMPORTANT = /!important/g;
const MEDIA = /@media[^{]*/g;
const ANCHO = /(min|max)-width:\s*([\d.]+)(px|rem|em)/g;
const VAR_DECL = /(^|[;{\s])(--[\w-]+)\s*:/g;
const CLASE = /\.(-?[_a-zA-Z][\w-]*)/g;

export function archivos(dir, ext) {
  const out = [];
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n.startsWith('.')) continue;
    const r = join(dir, n);
    if (statSync(r).isDirectory()) out.push(...archivos(r, ext));
    else if (ext.test(n)) out.push(r);
  }
  return out;
}

/** Capa de una hoja, según su carpeta (tabla §1 del plan). */
export function capa(rel) {
  if (/^(components|estilos)\//.test(rel)) return 'nuevo'; // sistema Tailwind + shadcn (tw-1 en adelante)
  if (rel.startsWith('kit/estilos/global/')) return 'php-global';
  if (/^kit\/estilos\/marco-/.test(rel)) return 'php-marco';
  if (rel === 'kit/estilos/01-variables.css') return 'php-variables';
  if (rel.startsWith('kit/estilos/ecovita/')) return 'ecovita';
  if (rel.startsWith('kit/estilos/modulos/')) return 'kit-modulos';
  if (rel.startsWith('kit/estilos/')) return 'kit';
  if (rel.startsWith('modulos/')) return 'modulo';
  return 'otra';
}

const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '');

/** Selectores de clase definidos en una hoja (solo la parte antes de cada «{»). */
function clasesDefinidas(css) {
  const set = new Set();
  const sel = css.replace(/\{[^{}]*\}/g, '{}'); // quita cuerpos simples
  for (const bloque of sel.split('{')) {
    const cabeza = bloque.split('}').pop();
    if (!cabeza || cabeza.trim().startsWith('@')) continue;
    for (const m of cabeza.matchAll(CLASE)) if (!/^\d/.test(m[1])) set.add(m[1]);
  }
  return set;
}

export function escanearHoja(ruta) {
  const crudo = readFileSync(ruta, 'utf8');
  const css = sinComentarios(crudo);
  const rel = relative(SRC, ruta);
  const cortes = {};
  let medias = 0;
  for (const m of css.matchAll(MEDIA)) {
    medias++;
    for (const w of m[0].matchAll(ANCHO)) {
      const px = w[3] === 'px' ? Number(w[2]) : Math.round(Number(w[2]) * 16);
      cortes[px] = (cortes[px] || 0) + 1;
    }
  }
  const vars = { ck: 0, eco: 0, otras: 0 };
  const nombresVar = new Set();
  for (const m of css.matchAll(VAR_DECL)) {
    const v = m[2];
    nombresVar.add(v);
    if (v.startsWith('--ck-')) vars.ck++;
    else if (v.startsWith('--eco-')) vars.eco++;
    else vars.otras++;
  }
  return {
    rel,
    capa: capa(rel),
    lineas: crudo.split('\n').length,
    hex: (css.match(HEX) || []).length,
    important: (css.match(IMPORTANT) || []).length,
    medias,
    cortes,
    vars,
    nombresVar,
    clases: clasesDefinidas(css),
    imports: [...css.matchAll(/@import\s+['"]([^'"]+)['"]/g)].map((m) => m[1]),
  };
}

/** Resuelve un import de CSS escrito en TS/TSX a una ruta relativa a src. */
export function resolverImport(desde, spec) {
  if (spec.startsWith('@/')) return spec.slice(2);
  if (spec.startsWith('.')) return relative(SRC, resolve(dirname(desde), spec));
  return null;
}

/** Datos de los .ts/.tsx: qué hojas importa cada módulo, qué piezas del kit usa y qué clases nombra. */
export function escanearCodigo() {
  const porModulo = {};
  const clasesUsadas = new Set();
  const enCodigo = { estiloEnLinea: 0, hexEnTsx: 0, claseArbitraria: 0 };
  for (const f of archivos(SRC, /\.(ts|tsx)$/)) {
    const rel = relative(SRC, f);
    const txt = readFileSync(f, 'utf8');
    for (const m of txt.matchAll(/['"`]([^'"`\n]*)['"`]/g))
      for (const p of m[1].split(/\s+/)) if (/^-?[_a-zA-Z][\w-]*$/.test(p)) clasesUsadas.add(p);
    const mod = rel.match(/^modulos\/([^/]+)\//)?.[1];
    if (!mod) continue;
    const d = (porModulo[mod] ||= { tsx: 0, lineasTsx: 0, hojas: new Set(), piezas: new Set() });
    d.tsx++;
    d.lineasTsx += txt.split('\n').length;
    for (const m of txt.matchAll(/import\s+['"]([^'"]+\.css)['"]/g)) {
      const r = resolverImport(f, m[1]);
      if (r) d.hojas.add(r);
    }
    for (const m of txt.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]@\/kit(?:\/[\w/-]+)?['"]/g))
      for (const n of m[1].split(',')) {
        const nombre = n.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0];
        if (nombre) d.piezas.add(nombre);
      }
    enCodigo.estiloEnLinea += (txt.match(/style=\{\{/g) || []).length;
    if (rel.endsWith('.tsx')) enCodigo.hexEnTsx += (txt.match(HEX) || []).length;
    enCodigo.claseArbitraria += (txt.match(/\b[a-z-]+-\[[^\]\s]+\]/g) || []).length;
  }
  return { porModulo, clasesUsadas, enCodigo };
}

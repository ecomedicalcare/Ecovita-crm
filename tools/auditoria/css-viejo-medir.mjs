#!/usr/bin/env node
// Medición honesta del CSS que no es Tailwind (hilo «Pasar el CSS viejo a Tailwind», 28-dic-2026).
// El contador de css-tope (css-inventario.mjs) da por «nuevo» todo lo que está en estilos/ y components/, aunque sean
// reglas escritas a mano dentro de un @utility. Este script mide TODO el CSS escrito a mano, esté donde esté, y dice
// qué clases siguen en uso, en qué módulo y en qué modal, y cuáles ya nadie usa.
// Uso:
//   node tools/auditoria/css-viejo-medir.mjs            resumen en la consola
//   node tools/auditoria/css-viejo-medir.mjs --json     todo en JSON (para el informe)
//   node tools/auditoria/css-viejo-medir.mjs --muertas  lista de clases y utilidades que nadie usa
//   node tools/auditoria/css-viejo-medir.mjs --dist     además, el peso del CSS construido (apps/web/dist/assets)
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import postcss from 'postcss';
import { RAIZ, SRC, archivos } from './css-escaneo.mjs';
import { valoresExactos } from './css-a-mano.mjs';

const arg = new Set(process.argv.slice(2));

/** Grupo de una hoja: qué clase de CSS es. */
function grupo(rel) {
  if (rel.startsWith('kit/estilos/')) return 'viejo-kit'; // hojas heredadas y del kit (capa crm)
  if (rel.startsWith('components/ecognia/')) return 'puente'; // clases ck-* rehechas con @apply
  if (rel === 'index.css' || rel.startsWith('estilos/')) return 'estilos';
  return 'otra';
}

// ── Palabras que aparecen en el código (posibles clases) ──────────────────────────────────────────────────────────
const usosPorPalabra = new Map(); // palabra → Set(archivo)
const prefijosDinamicos = new Set(); // `ck-btn-${x}` → «ck-btn-»
const codigo = archivos(SRC, /\.(ts|tsx)$/).filter((f) => !/\.test\.tsx?$/.test(f));
for (const f of codigo) {
  const rel = relative(SRC, f);
  const txt = readFileSync(f, 'utf8');
  const esMapaClases = /clases?\.ts$|variantes|estilos\.ts$/i.test(rel);
  for (const m of txt.matchAll(/['"`]([^'"`]*)['"`]/g)) {
    // Una palabra suelta que no está en className/cn() suele ser un ícono, un estado o un texto («error», «info»,
    // «file-text»): no cuenta como clase. Sí cuentan las cadenas de varias clases y los mapas de clases.
    const antes = txt.slice(Math.max(0, m.index - 40), m.index);
    const enClase =
      /class(Name)?\s*[=:]\s*\{?\s*(cn\(|clsx\()?\s*$|\b(cn|clsx|cva|twMerge)\(\s*([^)]*,\s*)?$|[cC]lases?\w*\s*[=:]\s*$|[cC]ls\w*\s*[=:]\s*$/.test(
        antes,
      );
    const esIcono = /\b(ico(no)?|icon|nombre|name)\s*[=:]\s*\{?\s*$/.test(antes);
    if (esIcono || (!enClase && !esMapaClases && !/\s/.test(m[1].trim()))) continue;
    for (const crudo of m[1].split(/[\s'"`{}()[\],]+/)) {
      for (const p of crudo.split(':')) {
        const w = p.replace(/^!/, '').replace(/!$/, '');
        if (!/^-?[_a-zA-Z][\w-]*$/.test(w)) continue;
        if (!usosPorPalabra.has(w)) usosPorPalabra.set(w, new Set());
        usosPorPalabra.get(w).add(rel);
      }
    }
    for (const d of m[1].matchAll(/([a-z][\w-]*-)\$\{/g)) prefijosDinamicos.add(d[1]);
  }
}
const usos = (c) => {
  const s = usosPorPalabra.get(c);
  if (s) return [...s];
  for (const p of prefijosDinamicos) if (c.startsWith(p)) return ['(dinámica)'];
  return [];
};

// ── Recorrido de cada hoja ────────────────────────────────────────────────────────────────────────────────────────
const CLASE = /\.(-?[_a-zA-Z][\w-]*)/g;
const MODIF = /^(is-|has-)|^(active|open|collapsed|show|hidden|disabled|activo|abierto|dark|light)$/;
const hojas = [];
for (const f of archivos(SRC, /\.css$/)) {
  const rel = relative(SRC, f);
  if (rel === 'estilos/quill.css') continue; // tema de la librería Quill (no es nuestro)
  const raiz = postcss.parse(readFileSync(f, 'utf8'));
  const h = {
    rel,
    grupo: grupo(rel),
    decl: 0,
    tokens: 0,
    apply: 0,
    hex: 0,
    keyframes: 0,
    utilidades: [],
    clases: new Map(),
  };
  raiz.walkAtRules((a) => {
    if (a.name === 'keyframes') h.keyframes++;
    if (a.name === 'apply') h.apply++;
  });
  raiz.walkDecls((d) => {
    const enTheme = d.parent?.type === 'atrule' && d.parent.name === 'theme';
    let p = d.parent;
    let enKf = false;
    while (p) {
      if (p.type === 'atrule' && p.name === 'keyframes') enKf = true;
      p = p.parent;
    }
    if (d.prop.startsWith('--') || enTheme) h.tokens++;
    else if (!enKf) {
      h.decl++;
      if (/#[0-9a-fA-F]{3,8}\b/.test(d.value)) h.hex++;
    }
  });
  raiz.walkAtRules('utility', (u) => {
    let decl = 0;
    let anidadas = 0;
    u.walkDecls((d) => {
      if (!d.prop.startsWith('--')) decl++;
    });
    u.walkRules(() => anidadas++);
    const nombre = u.params.trim().replace(/-\*$/, '-');
    h.utilidades.push({ nombre, decl, anidadas, usos: usos(nombre).length || (nombre.endsWith('-') ? 1 : 0) });
  });
  raiz.walkRules((r) => {
    let p = r.parent;
    while (p) {
      if (p.type === 'atrule' && p.name === 'keyframes') return;
      p = p.parent;
    }
    for (const sel of r.selectors || [])
      for (const m of sel.matchAll(CLASE)) if (!MODIF.test(m[1])) h.clases.set(m[1], (h.clases.get(m[1]) || 0) + 1);
  });
  hojas.push(h);
}

// Clases definidas en el CSS escrito a mano (fuera de lo que genera Tailwind) con sus usos
const definidas = new Map(); // clase → { hojas:Set, usos:[] }
for (const h of hojas)
  for (const c of h.clases.keys()) {
    if (!definidas.has(c)) definidas.set(c, { hojas: new Set(), usos: usos(c) });
    definidas.get(c).hojas.add(h.rel);
  }
const vivas = [...definidas].filter(([, d]) => d.usos.length);
const muertas = [...definidas].filter(([, d]) => !d.usos.length);

// Por módulo y por modal: qué archivos usan clases del CSS escrito a mano
const porModulo = new Map();
const modales = new Map();
const piezasKit = new Map();
for (const [c, d] of vivas)
  for (const f of d.usos) {
    const mod =
      f.match(/^modulos\/([^/]+)\//)?.[1] ||
      (f.startsWith('kit/')
        ? '(kit)'
        : f.startsWith('marco/')
          ? '(marco)'
          : f.startsWith('components/')
            ? '(componentes)'
            : null);
    if (!mod) continue;
    if (!porModulo.has(mod)) porModulo.set(mod, { archivos: new Set(), clases: new Set() });
    porModulo.get(mod).archivos.add(f);
    porModulo.get(mod).clases.add(c);
    if (/Modal|Dialogo|Panel|Hoja|Cajon/.test(f.split('/').pop())) {
      if (!modales.has(f)) modales.set(f, new Set());
      modales.get(f).add(c);
    }
    if (f.startsWith('kit/') || f.startsWith('components/')) {
      if (!piezasKit.has(f)) piezasKit.set(f, new Set());
      piezasKit.get(f).add(c);
    }
  }

const porGrupo = {};
for (const h of hojas) {
  const g = (porGrupo[h.grupo] ||= {
    hojas: 0,
    decl: 0,
    tokens: 0,
    hex: 0,
    apply: 0,
    keyframes: 0,
    utilidades: 0,
    utilidadesAMano: 0,
  });
  g.hojas++;
  g.decl += h.decl;
  g.tokens += h.tokens;
  g.hex += h.hex;
  g.apply += h.apply;
  g.keyframes += h.keyframes;
  g.utilidades += h.utilidades.length;
  g.utilidadesAMano += h.utilidades.filter((u) => u.anidadas > 0 || u.decl > 3).length;
}
const utilidades = hojas.flatMap((h) => h.utilidades.map((u) => ({ ...u, hoja: h.rel })));

// ── CSS construido ────────────────────────────────────────────────────────────────────────────────────────────────
function medirDist() {
  const dir = join(RAIZ, 'apps/web/dist/assets');
  if (!existsSync(dir)) return null;
  const out = [];
  const reglasPorHoja = {};
  for (const n of readdirSync(dir).filter((x) => x.endsWith('.css'))) {
    const txt = readFileSync(join(dir, n), 'utf8');
    const raiz = postcss.parse(txt);
    const capas = {};
    const set = new Set();
    raiz.each((nodo) => {
      const capa = nodo.type === 'atrule' && nodo.name === 'layer' ? nodo.params || '(sin nombre)' : '(sin capa)';
      capas[capa] = (capas[capa] || 0) + nodo.toString().length;
    });
    raiz.walkRules((r) => set.add(r.toString()));
    reglasPorHoja[n] = set;
    out.push({ hoja: n, bytes: txt.length, capas, reglas: set.size });
  }
  const nombres = Object.keys(reglasPorHoja);
  const idx = nombres.find((n) => n.startsWith('index-'));
  const mp = nombres.find((n) => n.startsWith('modulos-propios-'));
  let repetidas = 0;
  let bytesRepetidos = 0;
  if (idx && mp)
    for (const r of reglasPorHoja[mp])
      if (reglasPorHoja[idx].has(r)) {
        repetidas++;
        bytesRepetidos += r.length;
      }
  return { hojas: out, repetidas, bytesRepetidos };
}

const resumen = {
  fecha: new Date().toISOString().slice(0, 10),
  porGrupo,
  clasesDefinidas: definidas.size,
  clasesVivas: vivas.length,
  clasesMuertas: muertas.length,
  utilidades: utilidades.length,
  utilidadesMuertas: utilidades.filter((u) => !u.usos).length,
  utilidadesAMano: utilidades.filter((u) => u.anidadas > 0 || u.decl > 3).length,
  modulos: [...porModulo]
    .map(([m, d]) => ({ modulo: m, archivos: d.archivos.size, clases: d.clases.size }))
    .sort((a, b) => b.archivos - a.archivos),
  modales: [...modales].map(([f, s]) => ({ archivo: f, clases: s.size })).sort((a, b) => b.clases - a.clases),
  piezasKit: [...piezasKit].map(([f, s]) => ({ archivo: f, clases: s.size })).sort((a, b) => b.clases - a.clases),
  hojas: hojas
    .map((h) => ({
      hoja: h.rel,
      grupo: h.grupo,
      decl: h.decl,
      tokens: h.tokens,
      hex: h.hex,
      clases: h.clases.size,
      muertas: [...h.clases.keys()].filter((c) => !definidas.get(c).usos.length).length,
      utilidades: h.utilidades.length,
    }))
    .sort((a, b) => b.decl - a.decl),
  dist: arg.has('--dist') ? medirDist() : undefined,
};

if (arg.has('--json')) console.log(JSON.stringify(resumen, null, 1));
else if (arg.has('--muertas')) {
  for (const [c, d] of muertas.sort()) console.log(`clase  ${c}  ← ${[...d.hojas].join(', ')}`);
  for (const u of utilidades.filter((x) => !x.usos)) console.log(`util   ${u.nombre}  ← ${u.hoja}`);
} else {
  const { hojas: _h, modales: md, piezasKit: pk, modulos: mo, ...corto } = resumen;
  console.log(JSON.stringify(corto, null, 1));
  console.log('\nValores exactos [..] en @apply, por normalizar:', valoresExactos());
  console.log('\nMódulos que usan CSS escrito a mano:', mo.length);
  for (const m of mo)
    console.log(
      `  ${m.modulo.padEnd(22)} ${String(m.archivos).padStart(4)} archivos  ${String(m.clases).padStart(4)} clases`,
    );
  console.log('\nModales/paneles:', md.length, '  Piezas del kit/componentes:', pk.length);
}
if (arg.has('--top')) {
  const filas = vivas
    .map(([c, d]) => ({
      c,
      n: d.usos.filter((f) => f.startsWith('modulos/')).length,
      k: d.usos.filter((f) => !f.startsWith('modulos/')).length,
      h: [...d.hojas][0],
    }))
    .sort((a, b) => b.n - a.n);
  for (const f of filas.slice(0, Number(process.env.TOP || 60)))
    console.log(`${String(f.n).padStart(4)} mód ${String(f.k).padStart(3)} kit/marco  ${f.c}  ← ${f.h}`);
}

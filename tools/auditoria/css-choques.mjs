#!/usr/bin/env node
// Candado del plan CSS propio (tw-2): ninguna clase del CSS viejo puede llamarse igual que una utilidad de Tailwind.
// Si choca, la regla vieja (capa crm, a veces con !important) le gana o se mezcla con la utilidad: `p-5` valía 30 px y
// `.text-center { … !important }` anulaba `sm:text-left`. Uso: node tools/auditoria/css-choques.mjs (sale con 1 si hay).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { RAIZ, SRC, archivos, escanearHoja } from './css-escaneo.mjs';

// Mismo significado en los dos lados: se aceptan.
const PERMITIDAS = new Set(['sr-only', 'container']);

const req = createRequire(join(RAIZ, 'apps/web/package.json'));
const tw = (await import(req.resolve('tailwindcss'))).default;
const dir = dirname(req.resolve('tailwindcss/package.json'));
const tokens = readFileSync(join(SRC, 'estilos/tokens.css'), 'utf8').replace(/@import[^;]+;/g, '');
const compilador = await tw.compile(`@import 'tailwindcss/theme.css';\n@import 'tailwindcss/utilities.css';\n${tokens}`, {
  base: dir,
  loadStylesheet: async (id) => ({ base: dir, path: id, content: readFileSync(join(dir, id.replace('tailwindcss/', '')), 'utf8') }),
});

const donde = new Map();
for (const h of archivos(SRC, /\.css$/).map(escanearHoja)) {
  if (h.capa === 'nuevo') continue;
  for (const c of h.clases) if (!PERMITIDAS.has(c)) (donde.get(c) ?? donde.set(c, new Set()).get(c)).add(h.rel);
}
const css = compilador.build([...donde.keys()]);
const utilidades = new Set([...css.matchAll(/\.((?:[\w-]|\\.)+)\s*\{/g)].map((m) => m[1].replace(/\\/g, '')));
const choques = [...donde].filter(([c]) => utilidades.has(c));
if (choques.length) {
  console.error('✗ Clases del CSS viejo con el mismo nombre que una utilidad de Tailwind (renómbralas o bórralas):');
  for (const [c, hs] of choques) console.error(`  .${c}  ${[...hs].join(', ')}`);
  process.exit(1);
}
console.log('✓ Sin choques de nombres entre el CSS viejo y Tailwind.');

// Reglas de CSS escritas a mano en TODO apps/web/src, estén en kit/estilos, estilos/ o components/ (28-dic-2026).
// La Parte B movió reglas a estilos/tokens-*.css dentro de @utility: siguen siendo CSS a mano y el candado las cuenta.
// No cuenta variables (--x), @theme, @apply (ya es Tailwind), keyframes ni el tema de la librería Quill.
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import postcss from 'postcss';
import { SRC, archivos } from './css-escaneo.mjs';

export function reglasAMano() {
  let reglas = 0;
  let hex = 0;
  for (const f of archivos(SRC, /\.css$/)) {
    if (relative(SRC, f) === 'estilos/quill.css') continue;
    postcss.parse(readFileSync(f, 'utf8')).walkDecls((d) => {
      if (d.prop.startsWith('--')) return;
      for (let p = d.parent; p; p = p.parent)
        if (p.type === 'atrule' && (p.name === 'keyframes' || p.name === 'theme')) return;
      reglas++;
      if (/#[0-9a-fA-F]{3,8}\b/.test(d.value)) hex++;
    });
  }
  return { reglasAMano: reglas, hexAMano: hex };
}

/** Valores exactos entre corchetes dentro de @apply ([line-height:1.2], gap-[.55rem]): pasados a Tailwind, por normalizar. */
export function valoresExactos() {
  let n = 0;
  for (const f of archivos(SRC, /\.css$/))
    postcss.parse(readFileSync(f, 'utf8')).walkAtRules('apply', (a) => {
      n += (a.params.match(/\[[^\]]+\]/g) ?? []).length;
    });
  return n;
}

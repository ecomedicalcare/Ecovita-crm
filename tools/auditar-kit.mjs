#!/usr/bin/env node
/*
 * Auditoría del kit por módulo (pedido de Carlos, 19-nov-2026): revisa cada carpeta de apps/web/src/modulos contra las
 * piezas del módulo demostración (/kit) y las reglas de docs/flujo-migracion.md §1b–1g, y escribe docs/auditoria-kit.md.
 *
 *   node tools/auditar-kit.mjs            → informe en docs/auditoria-kit.md (y resumen en la consola)
 *   node tools/auditar-kit.mjs --estricto → además sale con código 1 si un módulo tiene una falla grave (✗)
 *
 * Es una revisión estática (lee el código, no abre la página): señala dónde mirar, no reemplaza la revisión a ojo.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const RAIZ = new URL('..', import.meta.url).pathname;
const MOD = path.join(RAIZ, 'apps/web/src/modulos');
const EST = path.join(RAIZ, 'apps/web/src/kit/estilos/ecovita');
const FUERA = new Set(['kit', 'login', 'migracion']);   // la muestra, el login (pantalla propia) y la copia de datos

const archivos = (dir) => readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return statSync(p).isDirectory() ? archivos(p) : [p]; });
const leer = (ls, ext) => ls.filter((f) => ext.test(f)).map((f) => ({ f, t: readFileSync(f, 'utf8') }));
const cuenta = (xs, re) => xs.reduce((n, x) => n + (x.t.match(re)?.length ?? 0), 0);
const donde = (xs, re, max = 3) => xs.filter((x) => re.test(x.t)).slice(0, max).map((x) => path.relative(MOD, x.f));

/**
 * Cada criterio devuelve [estado, nota]: 'ok' cumple · 'aviso' revisar · 'falla' no cumple · 'na' no aplica.
 * tsx = archivos .tsx/.ts del módulo; css = sus hojas (en la carpeta del módulo y en kit/estilos/ecovita/<módulo>*.css).
 */
const CRITERIOS = [
  ['Pestañas', 'PestanasGoo para 3+ secciones (nada de pestañas propias)', ({ tsx }) => {
    const goo = cuenta(tsx, /<PestanasGoo\b/g), propias = donde(tsx, /role="tablist"|<(?!PestanasGoo\b)[a-z]\w*\b[^>]*className="[^"]*(?:-tabs|__tabs)\b/);
    if (!goo && !propias.length) return ['na', ''];
    return propias.length && !goo ? ['falla', `pestañas propias en ${propias.join(', ')}`] : propias.length ? ['aviso', `también hay pestañas propias: ${propias.join(', ')}`] : ['ok', `${goo} PestanasGoo`];
  }],
  ['Botones', 'Boton / BotonIcono / ck-btn (los <button> sueltos solo para piezas propias: chips, celdas)', ({ tsx }) => {
    const kit = cuenta(tsx, /<Boton(?:Icono|Enlace)?\b|ck-btn/g), sueltos = cuenta(tsx, /<button\b/g);
    if (!kit && !sueltos) return ['na', ''];
    const r = sueltos / Math.max(1, kit + sueltos);
    return [r > 0.75 && sueltos > 8 ? 'aviso' : 'ok', `${kit} del kit · ${sueltos} <button> propios`];
  }],
  ['Listas', 'Tabla = .ck-lista + .ck-filas (la de Órdenes), con «Acciones»', ({ tsx }) => {
    // los impresos (pdf/) y los editores de documentos (editor/) arman su HTML con <table>: no cuentan. La tabla vieja del kit (.ck-table) sí.
    const vista = tsx.filter((x) => !/[\\/](pdf|editor)[\\/]|[\\/]imprimir\w*\.tsx?$/.test(x.f));
    const viejas = donde(vista, /<table className="ck-table/), otras = cuenta(vista, /<table(?! className="ck-table)\b/g), filas = cuenta(vista, /ck-filas\b/g);
    if (!viejas.length && !otras && !filas) return ['na', ''];
    if (viejas.length) return ['falla', `tabla vieja (.ck-table) en ${viejas.join(', ')}`];
    return otras ? ['aviso', `${filas} listas del kit y ${otras} <table> propia(s) (vista previa)`] : ['ok', `${filas} listas del kit`];
  }],
  ['Paginación', 'Paginacion del kit dentro de la lista', ({ tsx }) => {
    const usa = cuenta(tsx, /<Paginacion\b/g), pagina = tsx.some((x) => /\bpages\b|\bpaginas\b|\bpage:/.test(x.t));
    if (!pagina && !usa) return ['na', ''];
    return usa ? ['ok', `${usa} Paginacion`] : ['aviso', 'pagina datos sin <Paginacion>'];
  }],
  ['Modales', 'Modal / confirmar / toast del kit (nada de window.alert/confirm)', ({ tsx }) => {
    const nativos = donde(tsx, /\bwindow\.(?:alert|confirm|prompt)\(|(?<![.\w])alert\(/);
    const kit = cuenta(tsx, /<Modal\b|confirmar\(|toast\(/g);
    if (nativos.length) return ['falla', `diálogos nativos en ${nativos.join(', ')}`];
    return kit ? ['ok', `${kit} usos`] : ['na', ''];
  }],
  ['Apilado', 'ck-apilado en la página (secciones separadas, nada pegado)', ({ tsx }) => {
    const paginas = tsx.filter((x) => /className="ck-page\b/.test(x.t));
    if (!paginas.length) return ['na', ''];
    const sin = paginas.filter((x) => !/ck-apilado/.test(x.t)).map((x) => path.relative(MOD, x.f));
    return sin.length ? ['aviso', `sin ck-apilado: ${sin.slice(0, 3).join(', ')}`] : ['ok', `${paginas.length} página(s)`];
  }],
  ['Scroll', 'Scroll sutil: overflow con scroll-sutil o sin barra nativa', ({ tsx, css }) => {
    const ov = css.filter((x) => /overflow(?:-[xy])?:\s*auto|overflow(?:-[xy])?:\s*scroll/.test(x.t));
    if (!ov.length) return ['na', ''];
    const sin = ov.filter((x) => !/scrollbar-width:\s*(?:none|thin)|scroll-sutil|::-webkit-scrollbar/.test(x.t)).map((x) => path.basename(x.f));
    const sutil = cuenta(tsx, /scroll-sutil|useScrollSutil/g);
    return sin.length && !sutil ? ['aviso', `barra nativa posible en ${sin.slice(0, 3).join(', ')}`] : ['ok', `${ov.length} hoja(s) con scroll cuidado`];
  }],
  ['Colores', 'Acento con var(--ck-acc) / usePaleta; colores fijos solo semánticos', ({ tsx, css }) => {
    const acc = cuenta([...tsx, ...css], /--ck-acc|usePaleta|\b(?:bg|text|border|ring|outline|from|to|fill|stroke|accent)-primary\b/g), fijos = cuenta(tsx, /['"]#[0-9a-fA-F]{6}['"]/g);
    return [fijos > 25 && acc < 5 ? 'aviso' : 'ok', `${acc} usos del acento · ${fijos} colores fijos en TSX`];
  }],
  ['Responsive', 'Se ajusta solo: @container o @media en sus hojas (§1g)', ({ css }) => {
    if (!css.length) return ['na', 'usa solo el kit'];
    const cq = cuenta(css, /@container\b/g), mq = cuenta(css, /@media\b/g);
    return cq + mq ? ['ok', `${cq} @container · ${mq} @media`] : ['aviso', 'sus hojas no tienen reglas de ancho'];
  }],
  ['Estados', 'Vacío y carga del kit (Vacio, eco-esqueleto, FilaVacia…)', ({ tsx }) => {
    const n = cuenta(tsx, /<Vacio\b|eco-esqueleto|<Fila(?:Vacia|Cargando|Error)\b|ck-empty/g);
    return n ? ['ok', `${n}`] : ['aviso', 'sin estado vacío / de carga del kit'];
  }],
  ['Íconos', 'Icono del kit (nada de SVG sueltos ni emojis como ícono)', ({ tsx }) => {
    const svg = cuenta(tsx, /<svg\b/g), ico = cuenta(tsx, /<Icono\b/g);
    return [svg > 6 ? 'aviso' : 'ok', `${ico} Icono · ${svg} <svg> propios`];
  }],
  ['Oscuro', 'Claro y oscuro (estilos de tema o solo variables del kit)', ({ css }) => {
    if (!css.length) return ['ok', 'variables del kit'];
    const fijos = cuenta(css, /#[0-9a-fA-F]{3,6}\b/g), osc = cuenta(css, /data-theme="dark"|prefers-color-scheme/g), vars = cuenta(css, /var\(--ck-/g);
    return fijos > 40 && !osc ? ['aviso', `${fijos} colores fijos y sin reglas de oscuro`] : ['ok', `${vars} variables del kit · ${osc} reglas de oscuro`];
  }],
  // Regla de Carlos (28-nov-2026, §1i): barras y mapas de calor con 2D · 3D y burbuja de estado (kit/graficas).
  ['Gráficas 3D', 'Barras y mapas de calor con BarrasEstado / MapaCalor (2D · 3D y burbuja)', ({ tsx }) => {
    const kit = cuenta(tsx, /<(?:BarrasEstado|BarrasSeries|GraficaBarras|MapaCalor)\b/g);
    // Una configuración de barras que se le pasa a GraficaBarras ya cumple (dash-7: el adaptador la dibuja en 2D · 3D)
    const propias = donde(tsx.filter((x) => !/<(?:GraficaBarras|BarrasSeries)\b/.test(x.t) && !(kit > 0 && x.f.endsWith('.ts'))), /type:\s*'bar'|indexAxis:\s*'y'|className="[^"]*(?:calor|heat)[^"]*"/i, 9);
    if (!kit && !propias.length) return ['na', ''];
    return propias.length ? ['falla', `barras o calor sin vista 3D en ${propias.join(', ')}`] : ['ok', `${kit} con 2D · 3D`];
  }],
];

const ICONO = { ok: '✓', aviso: '⚠', falla: '✗', na: '—' };
// S8 (CMP-015): también el marco (Personalizar, Atajos, encabezado…), cada subcarpeta como «marco/<nombre>»
const MARCO = path.join(RAIZ, 'apps/web/src/marco');
const carpetas = (raiz, pref) => readdirSync(raiz).filter((m) => statSync(path.join(raiz, m)).isDirectory() && !FUERA.has(m)).sort().map((m) => [pref + m, path.join(raiz, m)]);
const mods = [...carpetas(MOD, ''), ...carpetas(MARCO, 'marco/')];
const estilos = readdirSync(EST);
const filas = mods.map(([m, dir]) => {
  const ls = archivos(dir);
  const css = [...leer(ls, /\.css$/), ...estilos.filter((f) => f.startsWith(m)).map((f) => ({ f: path.join(EST, f), t: readFileSync(path.join(EST, f), 'utf8') }))];
  const res = CRITERIOS.map(([, , fn]) => fn({ tsx: leer(ls, /\.tsx?$/), css }));
  const aplica = res.filter(([e]) => e !== 'na'), ok = aplica.filter(([e]) => e === 'ok').length;
  return { m, res, pct: aplica.length ? Math.round((ok / aplica.length) * 100) : 100, fallas: res.filter(([e]) => e === 'falla').length };
});

const cab = `| Módulo | ${CRITERIOS.map(([n]) => n).join(' | ')} | Cumple |\n|---|${CRITERIOS.map(() => ':-:').join('|')}|:-:|`;
const tabla = filas.map((r) => `| ${r.m} | ${r.res.map(([e]) => ICONO[e]).join(' | ')} | ${r.pct}% |`).join('\n');
const detalle = filas.map((r) => `### ${r.m} — ${r.pct}%\n\n${r.res.map(([e, n], i) => `- ${ICONO[e]} **${CRITERIOS[i][0]}**${n ? `: ${n}` : ''}`).join('\n')}`).join('\n\n');
const md = `# Auditoría del kit por módulo

Generado por \`node tools/auditar-kit.mjs\` (no editar a mano). Compara cada módulo con las piezas del módulo
demostración (\`/kit\`) y las reglas de \`docs/flujo-migracion.md\` §1b–1g. ✓ cumple · ⚠ revisar · ✗ no cumple · — no aplica.
Es una revisión estática del código: señala dónde mirar; la revisión final es a ojo (claro, oscuro, 320–1440 px).

## Criterios

${CRITERIOS.map(([n, d]) => `- **${n}:** ${d}`).join('\n')}

## Resumen

${cab}
${tabla}

## Detalle

${detalle}
`;
writeFileSync(path.join(RAIZ, 'docs/auditoria-kit.md'), md);
for (const r of filas) console.log(`${r.fallas ? '✗' : r.pct === 100 ? '✓' : '⚠'} ${r.m.padEnd(14)} ${String(r.pct).padStart(3)}%  ${r.res.map(([e]) => ICONO[e]).join(' ')}`);
console.log('\nInforme: docs/auditoria-kit.md');
if (process.argv.includes('--estricto') && filas.some((r) => r.fallas)) process.exit(1);

#!/usr/bin/env node
// Inventario del movimiento de Ecognia (docs/plan-auditoria-estilo-movimiento.md, ronda mov-0) y su candado (mov-5).
// Uso:
//   node tools/auditoria/movimiento-inventario.mjs           resumen en la consola
//   node tools/auditoria/movimiento-inventario.mjs --md      reescribe docs/auditoria/movimiento-inventario.md
//   node tools/auditoria/movimiento-inventario.mjs --base    reescribe la línea base docs/auditoria/movimiento-base.json
//   node tools/auditoria/movimiento-inventario.mjs --tope    sale con 1 si algún contador subió (solo puede bajar)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ } from './css-escaneo.mjs';
import { escanear } from './movimiento-escaneo.mjs';

const BASE = join(RAIZ, 'docs/auditoria/movimiento-base.json');
const MD = join(RAIZ, 'docs/auditoria/movimiento-inventario.md');
const arg = new Set(process.argv.slice(2));

const archivos = escanear();
const todos = archivos.flatMap((a) => a.efectos.map((e) => ({ ...e, rel: a.rel, dueno: a.dueno, guarda: a.guarda, clase: a.clase })));
const de = (f) => todos.filter(f);
const esModulo = (e) => e.dueno.startsWith('modulo:');
const literal = (e) => (e.tiempos || []).some((t) => t > 0) && !e.conToken && e.tipo !== 'tw-delay';

const c = {
  keyframes: de((e) => e.tipo === 'keyframes').length,
  keyframesModulo: de((e) => e.tipo === 'keyframes' && esModulo(e)).length,
  infinitas: de((e) => e.infinito).length,
  duracionesLiterales: de(literal).length,
  duracionesDistintas: new Set(de(literal).flatMap((e) => e.tiempos.filter((t) => t > 0))).size,
  transitionAll: de((e) => e.todo).length,
  transicionLayout: de((e) => e.layout).length,
  animacionesSinGuarda: de((e) => e.tipo === 'waapi' && !e.guarda).length,
  usosToken: de((e) => e.conToken).length,
};
const ETIQUETA = {
  keyframes: '`@keyframes` en total',
  keyframesModulo: '`@keyframes` en hojas de módulo (MOV-11)',
  infinitas: 'Animaciones infinitas (MOV-7)',
  duracionesLiterales: 'Duraciones escritas a mano (MOV-1)',
  duracionesDistintas: 'Duraciones distintas',
  transitionAll: '`transition-all` / `transition: all` (MOV-3)',
  transicionLayout: 'Transiciones de tamaño o posición (MOV-3)',
  animacionesSinGuarda: 'Animaciones de JS que no miran `sinMovimiento()` (MOV-6)',
  usosToken: 'Usos de `--ck-dur-*` / `--ck-ease` (sube = bien)',
};
const SUBE_BIEN = new Set(['usosToken', 'duracionesDistintas']);

// Por dueño
const duenos = [...new Set(todos.map((e) => e.dueno))].sort((a, b) => (a === 'kit' ? -1 : b === 'kit' ? 1 : a.localeCompare(b)));
const porDueno = duenos.map((d) => {
  const xs = todos.filter((e) => e.dueno === d);
  const n = (f) => xs.filter(f).length;
  return { d, kf: n((e) => e.tipo === 'keyframes'), inf: n((e) => e.infinito), lit: n(literal), all: n((e) => e.todo), lay: n((e) => e.layout), tw: n((e) => e.tipo === 'tw-animate'), sin: n((e) => e.tipo === 'waapi' && !e.guarda) };
});

if (arg.has('--tope')) {
  if (!existsSync(BASE)) { console.error('Falta docs/auditoria/movimiento-base.json: corre --base'); process.exit(1); }
  const base = JSON.parse(readFileSync(BASE, 'utf8')).contadores;
  const subieron = Object.keys(c).filter((k) => !SUBE_BIEN.has(k) && c[k] > (base[k] ?? Infinity));
  if (subieron.length) {
    console.error('✗ El movimiento escrito a mano subió (docs/plan-auditoria-estilo-movimiento.md, MOV-1…12):');
    for (const k of subieron) console.error(`  ${ETIQUETA[k]}: ${base[k]} → ${c[k]}`);
    console.error('  Usa los tokens --ck-dur-* / --ck-ease y las animaciones del kit. Si bajó, corre --base y súbelo.');
    process.exit(1);
  }
  const bajaron = Object.keys(c).filter((k) => !SUBE_BIEN.has(k) && c[k] < base[k]);
  console.log(`✓ Movimiento sin subir${bajaron.length ? ` (bajó: ${bajaron.join(', ')}; corre --base para fijarlo)` : ''}`);
  process.exit(0);
}

if (arg.has('--base')) {
  writeFileSync(BASE, JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), contadores: c }, null, 2) + '\n');
  console.log('Línea base escrita en docs/auditoria/movimiento-base.json');
}

const tabla = (cab, filas) => [`| ${cab.join(' | ')} |`, `|${cab.map(() => '---').join('|')}|`, ...filas.map((f) => `| ${f.join(' | ')} |`)].join('\n');
const donde = (e) => `\`${e.rel}:${e.linea}\``;
const lista = (xs, f) => (xs.length ? xs.map((e) => `- ${donde(e)} ${f(e)}`).join('\n') : '- Ninguno.');

const hist = {};
for (const e of de(literal)) for (const t of e.tiempos) if (t > 0) hist[t] = (hist[t] || 0) + 1;
const histTxt = Object.entries(hist).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ms (${n})`).join(', ');

const md = `# Inventario de movimiento de Ecognia

Generado por \`node tools/auditoria/movimiento-inventario.mjs --md\` (ronda mov-0 de
\`docs/plan-auditoria-estilo-movimiento.md\`). Lee el código, no el navegador: lo que corre de verdad en cada pantalla está
en \`docs/auditoria/movimiento-navegador.md\`. No se edita a mano.

## Contadores

${tabla(['Contador', 'Hoy'], Object.keys(c).map((k) => [ETIQUETA[k], String(c[k])]))}

Duraciones escritas a mano, de la más usada a la menos: ${histTxt || 'ninguna'}.

## Por dueño

Lo que anima el CSS lo apagan las reglas globales de Movimiento apagado (\`41-shell-v2.css\`) y de reducir movimiento
(\`11-animations.css\`). «JS sin guarda» = \`element.animate()\` en un archivo que no mira \`sinMovimiento()\`: eso no lo
apaga ninguna regla global.

${tabla(['Dueño', 'keyframes', 'infinitas', 'a mano', 'all', 'tamaño/posición', 'animate-*', 'JS sin guarda'], porDueno.map((p) => [p.d, p.kf, p.inf, p.lit, p.all, p.lay, p.tw, p.sin].map(String)))}

## Animaciones infinitas

${lista(de((e) => e.infinito), (e) => `\`${e.valor}\``)}

## Transiciones de tamaño o posición

${lista(de((e) => e.layout), (e) => `\`${e.valor}\``)}

## \`transition-all\`

${lista(de((e) => e.todo), () => '')}

## \`@keyframes\` de módulo

${lista(de((e) => e.tipo === 'keyframes' && esModulo(e)), (e) => `\`${e.nombre}\` (${e.dueno.slice(7)})`)}
`;

if (arg.has('--md')) {
  writeFileSync(MD, md);
  console.log('Inventario escrito en docs/auditoria/movimiento-inventario.md');
} else if (!arg.has('--base')) {
  for (const k of Object.keys(c)) console.log(`${ETIQUETA[k].padEnd(72)} ${c[k]}`);
}

#!/usr/bin/env node
// Inventario del CSS de Ecognia y su candado (docs/plan-css-propio.md, ronda tw-0, regla R6).
// Uso:
//   node tools/auditoria/css-inventario.mjs           resumen en la consola
//   node tools/auditoria/css-inventario.mjs --md      tablas en Markdown (para docs/auditoria/css-base.md)
//   node tools/auditoria/css-inventario.mjs --base    reescribe la línea base docs/auditoria/css-base.json
//   node tools/auditoria/css-inventario.mjs --tope    sale con 1 si algún contador subió o hay .css nuevos en modulos/
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, SRC, archivos, escanearHoja, escanearCodigo } from './css-escaneo.mjs';
import { reglasAMano } from './css-a-mano.mjs';

const BASE = join(RAIZ, 'docs/auditoria/css-base.json');
const arg = new Set(process.argv.slice(2));

const hojas = archivos(SRC, /\.css$/).map(escanearHoja);
const { porModulo, clasesUsadas, enCodigo } = escanearCodigo();

const suma = (xs, k) => xs.reduce((a, x) => a + x[k], 0);
const CAPAS = ['php-variables', 'php-global', 'php-marco', 'kit', 'ecovita', 'kit-modulos', 'modulo', 'otra', 'nuevo'];
const porCapa = Object.fromEntries(
  CAPAS.map((c) => {
    const hs = hojas.filter((h) => h.capa === c);
    return [c, { hojas: hs.length, lineas: suma(hs, 'lineas'), hex: suma(hs, 'hex'), important: suma(hs, 'important'), medias: suma(hs, 'medias') }];
  }),
);

// Cortes de @media (todas las hojas)
const cortes = {};
for (const h of hojas) for (const [px, n] of Object.entries(h.cortes)) cortes[px] = (cortes[px] || 0) + n;
const cortesOrden = Object.entries(cortes).sort((a, b) => b[1] - a[1]);

// Variables declaradas (nombres únicos) por familia
const nombres = new Set(hojas.flatMap((h) => [...h.nombresVar]));
const familias = { ck: 0, eco: 0, otras: 0 };
for (const v of nombres) familias[v.startsWith('--ck-') ? 'ck' : v.startsWith('--eco-') ? 'eco' : 'otras']++;
const declVar = { ck: 0, eco: 0, otras: 0 };
for (const h of hojas) for (const k of Object.keys(declVar)) declVar[k] += h.vars[k];

// Clases definidas en más de una capa (las que «se pisan»)
const dondeClase = new Map();
for (const h of hojas)
  for (const c of h.clases) {
    if (!dondeClase.has(c)) dondeClase.set(c, new Set());
    dondeClase.get(c).add(h.capa);
  }
const MODIFICADOR = /^(is-|has-)|^(active|open|collapsed|show|hidden|disabled)$/;
const pisadas = [...dondeClase].filter(([c, cs]) => cs.size > 1 && !MODIFICADOR.test(c)).map(([c, cs]) => ({ clase: c, capas: [...cs].sort() }));
pisadas.sort((a, b) => b.capas.length - a.capas.length || a.clase.localeCompare(b.clase));

// Selectores del PHP (global/ y marco-*) vivos o muertos según el código TS/TSX
const clasesPhp = new Set(hojas.filter((h) => h.capa.startsWith('php-')).flatMap((h) => [...h.clases]));
const phpVivas = [...clasesPhp].filter((c) => clasesUsadas.has(c));

// Por módulo: hojas propias (carpeta del módulo + kit/estilos/modulos importadas + ecovita/<clave>*)
const modulos = Object.entries(porModulo).map(([clave, d]) => {
  const propias = new Set(hojas.filter((h) => h.rel.startsWith(`modulos/${clave}/`)).map((h) => h.rel));
  for (const r of d.hojas) propias.add(r);
  for (const h of hojas) if (h.capa === 'ecovita' && h.rel.split('/').pop().startsWith(clave)) propias.add(h.rel);
  const hs = hojas.filter((h) => propias.has(h.rel));
  return {
    clave, tsx: d.tsx, lineasTsx: d.lineasTsx, piezasKit: d.piezas.size,
    hojas: hs.length, lineasCss: suma(hs, 'lineas'), hex: suma(hs, 'hex'), important: suma(hs, 'important'),
    listaHojas: hs.map((h) => h.rel).sort(),
  };
});
modulos.sort((a, b) => b.lineasCss - a.lineasCss || a.clave.localeCompare(b.clave));

const viejas = hojas.filter((h) => h.capa !== 'nuevo');
const totales = {
  hojas: viejas.length, lineas: suma(viejas, 'lineas'), hex: suma(viejas, 'hex'), important: suma(hojas, 'important'),
  medias: suma(hojas, 'medias'), lineasPhp: ['php-variables', 'php-global', 'php-marco'].reduce((a, c) => a + porCapa[c].lineas, 0),
  hojasEnModulos: porCapa.modulo.hojas, variablesUnicas: nombres.size, clasesPisadas: pisadas.length,
  ...reglasAMano(),
  estiloEnLinea: enCodigo.estiloEnLinea, hexEnTsxModulos: enCodigo.hexEnTsx, claseArbitraria: enCodigo.claseArbitraria,
};

if (arg.has('--base')) {
  const hojasModulos = hojas.filter((h) => h.capa === 'modulo').map((h) => h.rel).sort();
  const datos = { fecha: new Date().toISOString().slice(0, 10), totales, porCapa, hojasModulos,
    porModulo: Object.fromEntries(modulos.map((m) => [m.clave, { hojas: m.hojas, lineasCss: m.lineasCss, hex: m.hex, important: m.important }])) };
  writeFileSync(BASE, JSON.stringify(datos, null, 2) + '\n');
  console.log(`Línea base escrita en docs/auditoria/css-base.json (${totales.lineas} líneas de CSS).`);
} else if (arg.has('--tope')) {
  if (!existsSync(BASE)) { console.error('✗ Falta docs/auditoria/css-base.json (corre con --base).'); process.exit(1); }
  const base = JSON.parse(readFileSync(BASE, 'utf8'));
  const fallas = [];
  for (const k of ['lineas', 'hex', 'important', 'lineasPhp', 'hojasEnModulos', 'estiloEnLinea', 'hexEnTsxModulos', 'claseArbitraria'])
    if (totales[k] > base.totales[k]) fallas.push(`${k}: ${base.totales[k]} → ${totales[k]}`);
  const conocidas = new Set(base.hojasModulos);
  for (const h of hojas) if (h.capa === 'modulo' && !conocidas.has(h.rel)) fallas.push(`hoja nueva en modulos/: ${h.rel} (R5)`);
  if (fallas.length) {
    console.error('✗ El CSS viejo solo puede bajar (docs/plan-css-propio.md R5/R6):');
    for (const f of fallas) console.error('  ' + f);
    process.exit(1);
  }
  const bajo = ['lineas', 'hex', 'important', 'reglasAMano', 'hexAMano'].filter((k) => totales[k] < base.totales[k]);
  console.log(`✓ CSS sin subir.${bajo.length ? ' Bajó: ' + bajo.map((k) => `${k} ${base.totales[k]}→${totales[k]}`).join(', ') + '. Actualiza la base con --base.' : ''}`);
} else if (arg.has('--md')) {
  const fila = (xs) => `| ${xs.join(' | ')} |`;
  console.log('### Por capa\n' + fila(['Capa', 'Hojas', 'Líneas', 'Hex', '!important', '@media']) + '\n|---|--:|--:|--:|--:|--:|');
  for (const c of CAPAS) if (porCapa[c].hojas) console.log(fila([c, ...Object.values(porCapa[c])]));
  console.log(fila(['**Total**', totales.hojas, totales.lineas, totales.hex, totales.important, totales.medias]));
  console.log('\n### Cortes de @media más usados\n' + cortesOrden.slice(0, 20).map(([px, n]) => `${px} px (${n})`).join(' · '));
  console.log(`\n### Variables\nNombres únicos: ${nombres.size} (--ck-* ${familias.ck}, --eco-* ${familias.eco}, otras ${familias.otras}). Declaraciones: --ck-* ${declVar.ck}, --eco-* ${declVar.eco}, otras ${declVar.otras}.`);
  console.log(`\n### Selectores del PHP\nClases definidas en global/ y marco-*: ${clasesPhp.size}; nombradas en el código TS/TSX: ${phpVivas.length}; sin uso aparente: ${clasesPhp.size - phpVivas.length}.`);
  console.log(`\n### Clases definidas en más de una capa: ${pisadas.length}\n` + pisadas.slice(0, 40).map((p) => `\`.${p.clase}\` (${p.capas.join(', ')})`).join(' · '));
  console.log('\n### Por módulo\n' + fila(['Módulo', 'TS/TSX', 'Líneas TSX', 'Piezas del kit', 'Hojas', 'Líneas CSS', 'Hex', '!important']) + '\n|---|--:|--:|--:|--:|--:|--:|--:|');
  for (const m of modulos) console.log(fila([m.clave, m.tsx, m.lineasTsx, m.piezasKit, m.hojas, m.lineasCss, m.hex, m.important]));
  console.log(`\n### En el código de modulos/\nstyle={{…}}: ${enCodigo.estiloEnLinea} · hex en .tsx: ${enCodigo.hexEnTsx} · clases arbitrarias de Tailwind (x-[…]): ${enCodigo.claseArbitraria}`);
} else {
  console.log(totales);
  console.log('Cortes:', cortesOrden.slice(0, 10).map(([px, n]) => `${px}:${n}`).join(' '));
}

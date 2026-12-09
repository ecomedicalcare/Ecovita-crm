#!/usr/bin/env node
// lim-0 (Carlos, 9-dic-2026, docs/plan-ecognia-limpio.md): inventario de todo lo que todavía nombra o usa el CRM viejo
// (PHP, MySQL, ecomedicc.do, CRM_PUBLICO_URL, crm-pendiente, legacy_id) en apps/ y packages/.
// Separa comentarios, código y textos que ve el usuario. Escribe docs/modulos/limpio-anexo.md.
//   node tools/inventario-crm-viejo.mjs            (escribe el anexo)
//   node tools/inventario-crm-viejo.mjs --resumen  (solo los totales)
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const PATRON = /\.php\b|ecomedicc\.do|\bCRM\b|\bPHP\b|crm-pendiente|paginaCrmPendiente|CRM_PUBLICO_URL|MYSQL_|mysql2|legacy_id/;
// Lo que se borra entero en lim-1 (D4) o es generado: se cuenta aparte
const APARTE = /\/migracion\/|sql\.generado\.ts$|menu\.generado\.ts$/;
const VISIBLE = /['"`>][^'"`<]*(CRM|PHP|\.php|ecomedicc)[^'"`<]*['"`<]/;
// «CRM» como nombre de Ecognia (no del sistema viejo): se decide en D7
const NOMBRE = /(usuario|cuenta|acceso|corazón|todo el|las gráficas|formulario|lista|desarrollo|Papelera general<\/b>) del CRM|(al|usar el|abre el|todo el) CRM\b|el CRM (firma|hoy|usa)|en el CRM\b.*(conectado|Permisos)|CRM clínico|Admin \(CRM\)|personal \(CRM\)|Agendada en el CRM|Hoy el CRM/i;

const raiz = new URL('..', import.meta.url).pathname;
const archivos = execSync('git ls-files apps/web/src apps/api/src packages/shared/src', { cwd: raiz, encoding: 'utf8' }).split('\n').filter(Boolean);
const porArchivo = [], visibles = [], aparte = [];
for (const f of archivos) {
  let txt;
  try { txt = readFileSync(`${raiz}/${f}`, 'utf8'); } catch { continue; }
  if (!PATRON.test(txt)) continue;
  if (APARTE.test(f)) { aparte.push(f); continue; }
  let enBloque = false, com = 0, cod = 0;
  txt.split('\n').forEach((l, i) => {
    const s = l.trim();
    let esCom;
    if (enBloque) { esCom = true; enBloque = !s.includes('*/'); }
    else if (s.startsWith('/*') && !s.includes('*/')) { esCom = true; enBloque = true; }
    else esCom = /^(\/\/|\*|\/\*|\{\/\*)/.test(s);
    if (!PATRON.test(l)) return;
    const codigo = esCom ? '' : l.split(' // ')[0];
    if (!PATRON.test(codigo)) { com++; return; }
    cod++;
    if (VISIBLE.test(codigo)) visibles.push({ f, n: i + 1, s: s.slice(0, 140).replaceAll('|', '\\|'), nombre: NOMBRE.test(codigo) });
  });
  porArchivo.push({ f, com, cod });
}
const suma = (k) => porArchivo.reduce((a, x) => a + x[k], 0);
const resumen = `${porArchivo.length} archivos · ${suma('com')} líneas de comentario · ${suma('cod')} de código · ${visibles.length} textos a la vista`
  + ` (${visibles.filter((v) => v.nombre).length} usan «CRM» como nombre de Ecognia) · ${aparte.length} archivos de /migracion o generados`;
if (process.argv.includes('--resumen')) { console.log(resumen); process.exit(0); }

const area = (f) => f.split('/').slice(0, f.startsWith('packages') ? 3 : 5).join('/');
const areas = new Map();
for (const x of porArchivo) { const a = areas.get(area(x.f)) ?? { n: 0, com: 0, cod: 0 }; a.n++; a.com += x.com; a.cod += x.cod; areas.set(area(x.f), a); }
const md = [
  '# Anexo de lim-0: menciones del CRM viejo en el código',
  '',
  `> Generado por \`node tools/inventario-crm-viejo.mjs\` (no editar a mano). ${resumen}.`,
  '> Busca: `.php`, `PHP`, `CRM`, `ecomedicc.do`, `MYSQL_`, `mysql2`, `CRM_PUBLICO_URL`, `crm-pendiente` y `legacy_id`.',
  '',
  '## 1. Textos que ve el usuario',
  '',
  '«Nombre» = usa «CRM» para nombrar a Ecognia (D7). «Viejo» = habla del CRM PHP o de convivir con él (se quita en lim-1).',
  'La clasificación es automática: en lim-1 se revisa cada fila antes de cambiarla.',
  '',
  '| Archivo:línea | Tipo | Texto |',
  '|---|---|---|',
  ...visibles.map((v) => `| \`${v.f}:${v.n}\` | ${v.nombre ? 'Nombre' : 'Viejo'} | ${v.s.replaceAll('`', "'")} |`),
  '',
  '## 2. Por carpeta (comentarios y código)',
  '',
  '| Carpeta | Archivos | Líneas de comentario | Líneas de código |',
  '|---|---:|---:|---:|',
  ...[...areas].sort(([a], [b]) => a.localeCompare(b)).map(([a, x]) => `| \`${a}\` | ${x.n} | ${x.com} | ${x.cod} |`),
  '',
  '## 3. Se van enteros en lim-1 o son generados',
  '',
  ...aparte.map((f) => `- \`${f}\``),
  '',
];
writeFileSync(`${raiz}/docs/modulos/limpio-anexo.md`, md.join('\n'));
console.log(`✓ docs/modulos/limpio-anexo.md · ${resumen}`);

#!/usr/bin/env node
// Ecognia no se relaciona con el sistema anterior (Carlos, 7 y 9-dic-2026): ni en textos, ni en comentarios, ni en enlaces.
// Cuenta las menciones por archivo y su candado: solo pueden bajar.
// Uso:
//   node tools/auditoria/sin-sistema-anterior.mjs           resumen (los archivos con más menciones)
//   node tools/auditoria/sin-sistema-anterior.mjs --base    reescribe docs/auditoria/sin-sistema-anterior.json
//   node tools/auditoria/sin-sistema-anterior.mjs --tope    sale con 1 si un archivo sube o aparece uno nuevo con menciones
// Fuera de la cuenta, solo lo técnico: la copia de datos de /migracion, las migraciones SQL selladas (no se editan) y la
// lista de contraseñas prohibidas, y los dos buscadores (este y tools/inventario-crm-viejo.mjs).
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = new URL('../..', import.meta.url).pathname;
const BASE = join(RAIZ, 'docs/auditoria/sin-sistema-anterior.json');
const CARPETAS = ['apps/web/src', 'apps/api/src', 'packages/shared/src', 'tools', '.github'];
const FUERA = [/\/migracion\//, /sql\.generado\.ts$/, /acceso\/password\.ts$/, /sin-sistema-anterior\.mjs$/, /inventario-crm-viejo\.mjs$/];
const PATRON = /\.php\b|CRM PHP|CRM viejo|\b(el|del|al) PHP\b|como el CRM\b|carcopilator|ecomedicc|MAPA-CRM/gi;
const EXT = /\.(tsx?|mjs|cjs|js|css|ya?ml|md|sh|json)$/;
// lim-1b (Carlos, 10-dic-2026): conexiones al sistema anterior que no pueden volver nunca, ni en un comentario. Estas no
// tienen candado que baje: una sola deja el PR en rojo. Fuera de /migracion (la copia final de pacientes).
const PROHIBIDO = /ecomedicc\.do|CRM_PUBLICO_URL|crm-pendiente|paginaCrmPendiente|procesar-cita\.php/i;
const CODIGO = ['apps/web/src', 'apps/api/src', 'packages/shared/src'];

function recorrer(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n === 'dist' || n.startsWith('.git') && n !== '.github') continue;
    const p = join(dir, n), st = statSync(p);
    if (st.isDirectory()) recorrer(p, out); else if (EXT.test(n)) out.push(p);
  }
  return out;
}

const cuenta = {};
for (const c of CARPETAS) for (const p of recorrer(join(RAIZ, c))) {
  const r = relative(RAIZ, p);
  if (FUERA.some((x) => x.test(r))) continue;
  const n = (readFileSync(p, 'utf8').match(PATRON) || []).length;
  if (n) cuenta[r] = n;
}
const total = Object.values(cuenta).reduce((a, b) => a + b, 0);
const prohibidos = [];
for (const c of CODIGO) for (const p of recorrer(join(RAIZ, c))) {
  const r = relative(RAIZ, p);
  if (/\/migracion\//.test(r)) continue;
  readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (PROHIBIDO.test(l)) prohibidos.push(`  ${r}:${i + 1}: ${l.trim().slice(0, 120)}`); });
}
const arg = new Set(process.argv.slice(2));

if (arg.has('--base')) {
  writeFileSync(BASE, JSON.stringify({ total, archivos: cuenta }, null, 1) + '\n');
  console.log(`✓ Línea base: ${total} mención(es) en ${Object.keys(cuenta).length} archivo(s).`);
} else if (arg.has('--tope')) {
  if (prohibidos.length) {
    console.error('✗ Conexión al sistema anterior (lim-1b: dominio viejo, CRM_PUBLICO_URL, crm-pendiente o procesar-cita.php):');
    for (const x of prohibidos) console.error(x);
    process.exit(1);
  }
  const base = existsSync(BASE) ? JSON.parse(readFileSync(BASE, 'utf8')) : { total: 0, archivos: {} };
  const suben = Object.entries(cuenta).filter(([f, n]) => n > (base.archivos[f] ?? 0));
  if (suben.length) {
    console.error('✗ Menciones nuevas al sistema anterior (Ecognia no se relaciona con él; ver CLAUDE.md):');
    for (const [f, n] of suben) console.error(`  ${f}: ${base.archivos[f] ?? 0} → ${n}`);
    process.exit(1);
  }
  console.log(total < base.total ? `✓ Sin menciones nuevas. Bajaron: ${base.total} → ${total}. Actualiza la base con --base.` : '✓ Sin menciones nuevas al sistema anterior.');
} else {
  console.log(`${total} mención(es) en ${Object.keys(cuenta).length} archivo(s). Las que más:`);
  for (const [f, n] of Object.entries(cuenta).sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(`  ${String(n).padStart(4)}  ${f}`);
}

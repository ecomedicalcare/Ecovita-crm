/**
 * Auditoría de seguridad (1-ene-2027): fallas altas o críticas en los paquetes de producción (`npm audit`).
 * Sale con error si hay una que no está en CONOCIDAS o si pasó la fecha para volver a mirarla.
 * Uso: node tools/avisos-paquetes.mjs
 */
import { spawnSync } from 'node:child_process';

/** Paquete → hasta cuándo se acepta. Solo lo que ya tiene su ronda; el motivo va en docs/CHANGELOG.md. */
const CONOCIDAS = {
  zod: '2027-02-28',      // pasar a la versión 4 va en su propia ronda
  postcss: '2027-01-31',  // viene con Next 15 y solo se usa al compilar: se va con Next 16
};

const r = spawnSync('npm', ['audit', '--omit=dev', '--json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
let datos;
try { datos = JSON.parse(r.stdout); } catch { /* se avisa abajo */ }
if (!datos?.vulnerabilities) {
  console.error('✗ npm audit no respondió:', (datos?.message ?? r.stderr ?? '').slice(0, 300));
  process.exit(1);
}
const hoy = new Date().toISOString().slice(0, 10);
const graves = Object.values(datos.vulnerabilities).filter((v) => ['high', 'critical'].includes(v.severity));
const nuevas = graves.filter((v) => !(CONOCIDAS[v.name] >= hoy));
for (const v of graves) console.log(`${nuevas.includes(v) ? '✗' : '·'} ${v.name}: ${v.severity}${nuevas.includes(v) ? '' : ` (conocida, hasta ${CONOCIDAS[v.name]})`}`);
if (nuevas.length) { console.error(`✗ ${nuevas.length} falla(s) sin atender. Detalle: npm audit --omit=dev`); process.exit(1); }
console.log('✓ Sin fallas altas ni críticas nuevas en producción');

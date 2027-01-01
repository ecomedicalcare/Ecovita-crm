#!/usr/bin/env node
// Toda ruta de la API (apps/api/src/app/api/**/route.ts) debe exigir sesión con conAuth / rutaPerfil / rutaAdmin /
// soloSuperadmin, salvo las públicas de esta lista (login, validación por QR, reservas web, cron con clave…).
// Auditoría de seguridad (prevención): una ruta nueva sin protección deja el PR en rojo.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = new URL('../apps/api/src/app/api/', import.meta.url).pathname;
const PUBLICAS = new Set([
  'auth/login', 'auth/2fa', 'auth/acceso', 'auth/registro', 'auth/recuperar', 'auth/restablecer', 'auth/verificar-correo',
  'auth/refresh', 'auth/logout', 'auth/llave', 'auth/google', 'auth/google/callback', 'auth/microsoft', 'auth/microsoft/callback', 'publico/certificado', 'publico/evaluacion', 'publico/nota', 'publico/cita', 'publico/cita/horas', 'publico/cita/semana', 'publico/espera', 'publico/recepcion', 'publico/recepcion/mensaje', 'publico/recepcion/cita',
  // eco-8b: los mensajes de WhatsApp, Instagram y Messenger; Meta firma cada uno y la ruta revisa la firma
  'publico/meta',
  'publico/mi-cita', 'publico/mi-cita/horas', 'publico/volante', 'publico/honorario', 'publico/indicacion', 'publico/medico-legal', 'publico/reporte-salud', 'publico/pacs', 'publico/factura', 'publico/pase', 'publico/portal', 'publico/logo', 'publico/pagina/[...partes]', 'publico/og', 'publico/clinica',
  // des-2: el pase de imágenes (cookie httpOnly de la sesión) se verifica dentro de la ruta, con el permiso de cada carpeta
  'archivos/img',
  // pon-3a: relojes de ponche; el ADMS se reconoce por su serie e IP y la API por la llave del reloj
  'reloj/iclock/[ruta]', 'reloj/marcas',
  // pon-3b: eventos HTTP (Hikvision, Dahua…) con la llave del reloj en la cabecera o en la dirección
  'reloj/eventos', 'reloj/eventos/[llave]',
  // pon-5: la tablet de ponche, con la llave del enlace de su sede (solo se guarda su huella; se quita en Nómina › Ponche)
  'ponche-tableta/[accion]',
  // pacs-d1: el puente PACS de la clínica entra con su clave (vence y se revoca en Configuración › PACS)
  'pacs/puente/[accion]',
  // pacs-d6: el servidor del visor en la nube pregunta si una clave vale, con la clave de servicio (VISOR_CLAVE_SERVICIO)
  'pacs/visor/[accion]',
  'cron/agenda', 'cron/padron', 'health', 'tv', 'dashboard/tv',
]);
const GUARDAS = /\b(conAuth|rutaPerfil|rutaAdmin|soloSuperadmin)\s*[(<]/;

const rutas = [];
const recorrer = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) recorrer(p);
    else if (n === 'route.ts') rutas.push(p);
  }
};
recorrer(RAIZ);

const malas = [];
for (const p of rutas) {
  const clave = relative(RAIZ, p).replace(/\/route\.ts$/, '').replace(/\\/g, '/');
  const txt = readFileSync(p, 'utf8');
  const metodos = [...txt.matchAll(/export\s+(?:const|async function|function)\s+(GET|POST|PUT|PATCH|DELETE)\b([^\n]*)/g)];
  if (PUBLICAS.has(clave)) continue;
  for (const [, m, resto] of metodos) if (!GUARDAS.test(resto)) malas.push(`${clave} (${m})`);
}
if (malas.length) {
  console.error('✗ Rutas de la API sin conAuth (o agrégalas a la lista de públicas en tools/revisar-rutas.mjs si deben serlo):');
  for (const m of malas) console.error(`  · ${m}`);
  process.exit(1);
}
console.log(`✓ ${rutas.length} rutas de la API: todas protegidas o públicas a propósito`);

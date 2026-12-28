// Arranque del paquete standalone bajo iisnode (SmarterASP / IIS).
// tools/empaquetar-smarterasp.sh lo copia como server.js, en lugar del que genera Next.
// iisnode entrega en process.env.PORT un "named pipe" (\\.\pipe\...), no un número; el server.js de Next
// hace parseInt(PORT) y fallaría. Aquí se escucha directamente en lo que llegue.
const path = require('node:path');
const fs = require('node:fs');
const { createServer } = require('node:http');

const dir = __dirname;
process.env.NODE_ENV = 'production';
process.chdir(dir);

// Variables de entorno: se leen de .env.production (o .env) de esta carpeta, subido a mano por FTP.
// Se cargan aquí explícitamente, sin depender de Next. Las que ya existan en el proceso no se pisan.
function cargarEnv() {
  for (const nombre of ['.env.production', '.env']) {
    const ruta = path.join(dir, nombre);
    if (!fs.existsSync(ruta)) continue;
    const texto = fs.readFileSync(ruta, 'utf8').replace(/^﻿/, '');
    for (const linea of texto.split(/\r?\n/)) {
      const m = linea.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!m) continue;
      let valor = m[2];
      const q = valor[0];
      if ((q === "'" || q === '"') && valor.endsWith(q) && valor.length >= 2) valor = valor.slice(1, -1);
      if (process.env[m[1]] === undefined) process.env[m[1]] = valor;
    }
    process.env.ECOVITA_ENV_ARCHIVO = nombre;
    console.log(`[ecovita] variables cargadas de ${nombre}`);
    return;
  }
  console.warn('[ecovita] no se encontró .env.production en', dir);
}
cargarEnv();

const { config } = JSON.parse(fs.readFileSync(path.join(dir, '.next', 'required-server-files.json'), 'utf8'));
process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(config);

// SEG-C-001 (auditoría 27-dic-2026): un archivo de /assets/ o /marca/ que no existe caía en la página de React con la
// caché de un año de esas carpetas; un CDN delante la guardaría como si fuera el JavaScript y dejaría el CRM en blanco
// para todos (caché envenenada). Aquí se responde 404 sin guardar, antes de que llegue a Next.
const PUBLICO = path.join(dir, 'public');
function estaticoInexistente(url) {
  const ruta = String(url || '').split('?')[0];
  if (!/^\/(assets|marca)\//.test(ruta)) return false;
  let nombre;
  try { nombre = decodeURIComponent(ruta); } catch { return true; }
  const archivo = path.join(PUBLICO, path.normalize(nombre));
  if (!archivo.startsWith(PUBLICO + path.sep)) return true;
  try { return !fs.statSync(archivo).isFile(); } catch { return true; }
}

const next = require('next');
// cap-1 (docs/plan-capacidad.md, LAT-006/REN-306): el JSON de la API salía sin comprimir (la Agenda de un día con 200
// citas eran 209 KB; comprobado con curl --compressed). Next quita el Content-Encoding que ponga una ruta y solo
// comprime con `next start`, no con un servidor propio como este. Aquí se usa la misma pieza que usa Next (compression,
// gzip a partir de 1 KB); zlib corre en los hilos de libuv, fuera del hilo de JavaScript. Las rutas de la API ponen el
// Content-Type como lista (['application/json']) y el filtro de compression solo entiende texto: se deja en texto.
const compresion = require('next/dist/compiled/compression');
const comprimir = compresion({
  filter: (req, res) => {
    const tipo = res.getHeader('content-type');
    if (Array.isArray(tipo)) res.setHeader('content-type', String(tipo[0] ?? ''));
    return compresion.filter(req, res);
  },
});
const app = next({ dev: false, dir, conf: config });
const handle = app.getRequestHandler();
const port = process.env.PORT || 4000;

app
  .prepare()
  .then(() => {
    // HTTPS obligatorio (auditoría 2026-11): con FORZAR_HTTPS=true en .env.production, todo lo que llegue por http se
    // manda a https (iisnode pasa «x-iisnode-https» gracias a promoteServerVars del web.config). Apagado mientras el
    // subdominio no tenga certificado, para no dejar el sitio sin acceso.
    const forzar = process.env.FORZAR_HTTPS === 'true';
    const esHttps = (req) => String(req.headers['x-iisnode-https'] ?? '').toLowerCase() === 'on' || req.headers['x-forwarded-proto'] === 'https';
    // Mudanza de dirección (docs/plan-dominios.md §4, 28-dic-2026): lo que llegue a un dominio de DOMINIOS_VIEJOS
    // (la dirección anterior del sitio) se manda con 301 a APP_URL, con la misma ruta. Así siguen abriendo los QR impresos y
    // los enlaces de correos viejos. El destino sale de APP_URL, nunca del encabezado Host.
    const viejos = String(process.env.DOMINIOS_VIEJOS || '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
    const destino = /^https:\/\/[a-z0-9.-]+$/i.test(String(process.env.APP_URL || '').replace(/\/+$/, '')) ? String(process.env.APP_URL).replace(/\/+$/, '') : '';
    const esViejo = (req) => destino !== '' && viejos.includes(String(req.headers.host || '').toLowerCase().split(':')[0]);
    createServer((req, res) => {
      if (esViejo(req)) { res.writeHead(301, { Location: `${destino}${req.url}`, 'Cache-Control': 'no-store' }); return res.end(); }
      if (forzar && !esHttps(req) && req.headers.host) { res.writeHead(301, { Location: `https://${req.headers.host}${req.url}` }); return res.end(); }
      if (estaticoInexistente(req.url)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        return res.end('No encontrado');
      }
      return comprimir(req, res, () => handle(req, res));
    }).listen(port, () => console.log(`[ecovita] escuchando en ${port}`));
  })
  .catch((err) => {
    console.error('[ecovita] no pudo arrancar', err);
    process.exit(1);
  });

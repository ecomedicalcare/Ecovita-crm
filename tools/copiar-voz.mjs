#!/usr/bin/env node
// Voces gratuitas de Eco (eco-9): arma en apps/web/public/voz/ los modelos de Kokoro y Supertonic 3 que el navegador baja una
// vez y solo si se enciende la voz, servidos desde Ecognia (sin CDN, por la CSP). Salen de node_modules, en trozos de 16 MB
// para que ningún archivo sea enorme. No se sube al repo (.gitignore).  Uso: node tools/copiar-voz.mjs
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const web = new URL('../apps/web/', import.meta.url).pathname, req = createRequire(join(web, 'package.json'));
const destino = join(web, 'public/voz'), propias = new URL('./voz/', import.meta.url).pathname, sello = join(destino, 'indice.json');
const VERSION = 'kokoro-1.0.0+supertonic-0.1.1', TROZO = 16 * 1024 * 1024;
if (existsSync(sello) && JSON.parse(readFileSync(sello, 'utf8')).version === VERSION) {
  console.log('✓ voces de Eco en apps/web/public/voz (ya estaban)');
  process.exit(0);
}
rmSync(destino, { recursive: true, force: true });
const archivos = {};
function guardar(nombre, datos) {
  mkdirSync(dirname(join(destino, nombre)), { recursive: true });
  const trozos = Math.ceil(datos.length / TROZO);
  for (let i = 0; i < trozos; i++) writeFileSync(join(destino, `${nombre}.${i}.bin`), datos.subarray(i * TROZO, (i + 1) * TROZO));
  archivos[nombre] = { peso: datos.length, trozos };
}

const kokoro = dirname(req.resolve('kokoro-q8-shards/package.json'));
guardar('kokoro/modelo', Buffer.concat(Array.from({ length: 6 }, (_, i) => readFileSync(join(kokoro, `kokoro-q8.part${i}.bin`)))));
for (const v of ['ef_dora', 'em_alex', 'em_santa']) guardar(`kokoro/${v}`, readFileSync(join(propias, `${v}.bin`)));

// Los paquetes de Supertonic traen cada trozo en base64 dentro de un módulo; `voice.js` dice cuáles forman cada archivo
const paquete = (n) => (n === '@3sln/donki-lle-voice-multi' ? dirname(req.resolve(`${n}/voice.js`)) : dirname(dirname(req.resolve(`${n}/c/000.js`))));
const { default: st } = await import(join(paquete('@3sln/donki-lle-voice-multi'), 'voice.js'));
for (const [nombre, { size, parts }] of Object.entries(st.files)) {
  if (nombre === 'tts.json') continue;
  const datos = Buffer.concat(parts.map((p) => {
    const [, n, ruta] = /^(@3sln\/[\w-]+)@[\d.]+\/(.+)$/.exec(p);
    return Buffer.from(/"([^"]*)"/.exec(readFileSync(join(paquete(n), ruta), 'utf8'))[1], 'base64');
  }));
  if (datos.length !== size) throw new Error(`${nombre}: ${datos.length} de ${size} bytes`);
  guardar(`supertonic/${nombre.replace(/\.\w+$/, '')}`, datos);
}
copyFileSync(join(propias, 'LEEME.md'), join(destino, 'LICENCIAS.md'));
// Al final: si se corta a medias, la próxima vez empieza de nuevo
writeFileSync(sello, JSON.stringify({ version: VERSION, archivos }));
console.log(`✓ voces de Eco en apps/web/public/voz (${Math.round(Object.values(archivos).reduce((n, a) => n + a.peso, 0) / 1e6)} MB)`);

#!/usr/bin/env node
// Hablarle a Eco (eco-13): arma en apps/web/public/oido/ el modelo que convierte la voz en texto dentro del navegador (Whisper base,
// 8 bits, de npm `tempest-whisper-base`), en trozos de 16 MB. No se sube al repo (.gitignore).  Uso: node tools/copiar-oido.mjs
//
// El modelo original siempre procesa 30 segundos, aunque la frase dure tres. Aquí se le saca la tabla de posiciones para dársela del
// largo de la frase: así tarda la tercera parte. Los pesos son los mismos.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const web = new URL('../apps/web/', import.meta.url).pathname, destino = join(web, 'public/oido'), sello = join(destino, 'indice.json');
const VERSION = 'whisper-base-1', TROZO = 16 * 1024 * 1024;
if (existsSync(sello) && JSON.parse(readFileSync(sello, 'utf8')).version === VERSION) {
  console.log('✓ oído de Eco en apps/web/public/oido (ya estaba)');
  process.exit(0);
}
rmSync(destino, { recursive: true, force: true });
mkdirSync(destino, { recursive: true });
const origen = dirname(createRequire(join(web, 'package.json')).resolve('tempest-whisper-base/package.json')), { files } = JSON.parse(readFileSync(join(origen, 'model.json'), 'utf8'));
const leer = (ruta) => {
  const d = readFileSync(join(origen, 'model', ruta)), { sha256 } = files.find((f) => f.path === ruta);
  if (createHash('sha256').update(d).digest('hex') !== sha256) throw new Error(`${ruta}: no es el archivo publicado`);
  return d;
};
const archivos = {};
function guardar(nombre, datos) {
  const trozos = Math.ceil(datos.length / TROZO);
  for (let i = 0; i < trozos; i++) writeFileSync(join(destino, `${nombre}.${i}.bin`), datos.subarray(i * TROZO, (i + 1) * TROZO));
  archivos[nombre] = { peso: datos.length, trozos };
}

// ── Un modelo ONNX es un mensaje protobuf: aquí solo se separan y se juntan sus campos ──
function numero(b, i) { let v = 0, p = 1; for (;;) { const x = b[i++]; v += (x & 127) * p; if (x < 128) return [v, i]; p *= 128; } }
const comoNumero = (n) => { const o = []; for (; n > 127; n = Math.floor(n / 128)) o.push((n % 128) + 128); return Buffer.from([...o, n]); };
/** [{ campo, entero, datos }]: `entero` es el campo completo tal cual; `datos`, su contenido. */
function campos(b) {
  const l = [];
  for (let i = 0; i < b.length;) {
    const ini = i, [t, k] = numero(b, i), tipo = t % 8;
    let datos = null, fin = k;
    if (tipo === 0) fin = numero(b, k)[1];
    else if (tipo === 1) fin = k + 8;
    else if (tipo === 5) fin = k + 4;
    else if (tipo === 2) { const [n, j] = numero(b, k); datos = b.subarray(j, j + n); fin = j + n; }
    else throw new Error('protobuf desconocido');
    l.push({ campo: (t - tipo) / 8, entero: b.subarray(ini, fin), datos }); i = fin;
  }
  return l;
}
const campo = (n, datos) => Buffer.concat([comoNumero(n * 8 + 2), comoNumero(datos.length), datos]);
const texto = (l, n) => l.find((c) => c.campo === n)?.datos?.toString('utf8');
/** Una entrada o salida de números decimales, sin decir su forma (depende del largo de la frase). */
const libre = (nombre) => Buffer.concat([campo(1, Buffer.from(nombre)), campo(2, campo(1, Buffer.from([8, 1])))]);

const POS = 'embed_positions.weight';
let tabla = null;
const cuerpo = Buffer.concat(campos(leer('onnx/encoder_model_int8.onnx')).map((c) => {
  if (c.campo !== 7) return c.entero;
  const partes = [];
  for (const g of campos(c.datos)) {
    if (g.campo === 13) continue; // formas calculadas para 30 segundos
    if (g.campo === 5) { const t = campos(g.datos); if (texto(t, 8) === POS) { tabla = t.find((x) => x.campo === 9).datos; continue; } }
    partes.push(g.campo === 11 || g.campo === 12 ? campo(g.campo, libre(texto(campos(g.datos), 1))) : g.entero);
  }
  return campo(7, Buffer.concat([...partes, campo(11, libre(POS))]));
}));
if (tabla?.length !== 1500 * 512 * 4) throw new Error('la tabla de posiciones no es la esperada');
guardar('codificador', cuerpo);
guardar('posiciones', tabla);
guardar('decodificador', leer('onnx/decoder_model_merged_int8.onnx'));
const letras = [];
for (const [k, i] of Object.entries(JSON.parse(leer('tokenizer.json')).model.vocab)) letras[i] = k;
guardar('letras', Buffer.from(JSON.stringify({ letras: letras.slice(0, 50257), callar: JSON.parse(leer('generation_config.json')).suppress_tokens })));
for (const a of ['LICENSE', 'NOTICE']) copyFileSync(join(origen, a), join(destino, `${a}.txt`));
// Al final: si se corta a medias, la próxima vez empieza de nuevo
writeFileSync(sello, JSON.stringify({ version: VERSION, archivos }));
console.log(`✓ oído de Eco en apps/web/public/oido (${Math.round(Object.values(archivos).reduce((n, a) => n + a.peso, 0) / 1e6)} MB)`);

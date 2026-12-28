#!/usr/bin/env node
// Graba los recorridos de Eco con cada voz gratuita (eco-9) en apps/web/public/dichos/<voz>/<huella>.mp3. Así suenan al
// instante, también en el celular, sin bajar ningún modelo. Solo graba lo que falta y borra lo que ya no se dice.
// Necesita ffmpeg y `npm run build -w packages/shared`.  Uso: node tools/grabar-voz.mjs [voz…] [--revisar]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import * as s from '@ecovita/shared';

const raiz = new URL('../', import.meta.url).pathname, modelos = join(raiz, 'apps/web/public/voz'), salida = join(raiz, 'apps/web/public/dichos');
const revisar = process.argv.includes('--revisar'), pedidas = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const nombres = s.PERSONAJES.map((k) => s.PERSONALIDADES[k].nombre).filter(Boolean);

// Lo que no lleva datos: cada paso de cada recorrido, los saludos (eco-15) y la frase de prueba, con el nombre de cada personalidad si lo dice
const textos = new Map(), anotar = (t) => { const d = s.paraDecir(t); textos.set(s.huellaDicho(d), d); };
for (const k of s.CLAVES_RECORRIDO)
  for (const p of ['intro', ...s.PASOS_RECORRIDO[k].keys(), 'fin']) for (const n of nombres) anotar(s.conNombre(s.dichoRecorrido(k, p), n));
for (const n of nombres) anotar(s.fraseDePrueba(n));
for (const k of s.CLAVES_FRASE) anotar(s.fraseDicha(k));

const voces = s.VOCES_GRATIS.filter((v) => !pedidas.length || pedidas.includes(v.id));
const falta = (v) => [...textos].filter(([h]) => !existsSync(join(salida, v.id, `${h}.mp3`)));
if (revisar) {
  for (const v of voces) console.log(`${v.nombre}: faltan ${falta(v).length} de ${textos.size}`);
  process.exit(voces.some((v) => falta(v).length) ? 1 : 0);
}

const tmp = mkdtempSync(join(tmpdir(), 'voz-')), listo = join(tmp, 'motor.mjs');
await build({ entryPoints: [join(raiz, 'apps/web/src/marco/eco/voz/motor.ts')], bundle: true, format: 'esm', platform: 'node', outfile: listo, logLevel: 'error' });
const { montar, recortar, aWav } = await import(listo);
// ORT_NODE=ruta a onnxruntime-node (no es dependencia del proyecto) va unas cuatro veces más rápido que el del navegador
const nativo = process.env.ORT_NODE ? (await import(process.env.ORT_NODE)).default : null, web = nativo ? null : await import('onnxruntime-web');
if (web) web.env.wasm.numThreads = 1;
const ort = nativo ? { Tensor: nativo.Tensor, InferenceSession: { create: (b) => nativo.InferenceSession.create(b, { intraOpNumThreads: 1, interOpNumThreads: 1 }) } } : web;
const indice = JSON.parse(readFileSync(join(modelos, 'indice.json'), 'utf8')).archivos;
const leer = async (n) => new Uint8Array(Buffer.concat(Array.from({ length: indice[n].trozos }, (_, i) => readFileSync(join(modelos, `${n}.${i}.bin`)))));
const motores = {};
for (const v of voces) {
  const dir = join(salida, v.id), pendientes = falta(v);
  mkdirSync(dir, { recursive: true });
  for (const [i, [h, texto]] of pendientes.entries()) {
    const decir = await (motores[v.modelo] ??= montar(ort, v.modelo, leer, 8)), partes = [];
    for (const f of s.partirFrases(texto)) partes.push(recortar(await decir(f, v.id)));
    const todo = new Float32Array(partes.reduce((n, p) => n + p.muestras.length, 0));
    let en = 0;
    for (const p of partes) { todo.set(p.muestras, en); en += p.muestras.length; }
    // Mismo volumen para todas las voces
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', 'pipe:0', '-af', 'loudnorm=I=-18:TP=-2:LRA=11', '-ac', '1', '-ar', '24000', '-b:a', '24k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', join(dir, `${h}.mp3`)], { input: aWav({ muestras: todo, hz: partes[0].hz }) });
    if (r.status) throw new Error(String(r.stderr));
    if (i % 20 === 0) console.log(`${v.nombre}: ${i + 1} de ${pendientes.length}`);
  }
  for (const f of readdirSync(dir)) if (!textos.has(f.replace('.mp3', ''))) rmSync(join(dir, f));
}
rmSync(tmp, { recursive: true, force: true });
// La pantalla solo pide lo que está grabado con todas las voces
const completas = s.VOCES_GRATIS.filter((v) => !falta(v).length).map((v) => v.id);
writeFileSync(join(salida, 'indice.json'), JSON.stringify({ voces: completas, dichos: [...textos.keys()] }));
console.log(`✓ ${textos.size} frases en ${completas.length} de ${s.VOCES_GRATIS.length} voces`);

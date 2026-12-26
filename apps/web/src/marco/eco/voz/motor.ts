import type { InferenceSession, Tensor } from 'onnxruntime-web';
import { VOCES_GRATIS, fichas, fonemas, type ModeloGratis, type VozGratis } from '@ecovita/shared';

/**
 * eco-9 · Las voces gratuitas: de una frase ya puesta como se dice a su sonido, con Kokoro o Supertonic 3. No sabe dónde corre:
 * lo usan el trabajador del navegador (`trabajador.ts`) y la herramienta que graba los recorridos (tools/grabar-voz.mjs).
 */
export interface Sonido { muestras: Float32Array; hz: number }
export type Decir = (frase: string, voz: VozGratis) => Promise<Sonido>;
interface Ort { InferenceSession: typeof InferenceSession; Tensor: typeof Tensor }
export type Leer = (archivo: string) => Promise<Uint8Array<ArrayBuffer>>;

const floats = (b: Uint8Array<ArrayBuffer>, salto = 0) => new Float32Array(b.buffer, b.byteOffset + salto, (b.byteLength - salto) >> 2);
const lugar = (v: VozGratis) => VOCES_GRATIS.find((x) => x.id === v)!.n;
const enteros = (o: Ort, l: number[]) => new o.Tensor('int64', BigInt64Array.from(l, BigInt), [1, l.length]);

async function kokoro(o: Ort, leer: Leer): Promise<Decir> {
  const s = await o.InferenceSession.create(await leer('kokoro/modelo')), voces = new Map<VozGratis, Float32Array>();
  return async (frase, voz) => {
    let estilos = voces.get(voz);
    if (!estilos) voces.set(voz, (estilos = floats(await leer(`kokoro/${voz}`))));
    const ids = fichas(fonemas(frase)), fila = 256 * Math.min(ids.length, estilos.length / 256 - 1);
    const r = await s.run({ input_ids: enteros(o, [0, ...ids, 0]), style: new o.Tensor('float32', estilos.slice(fila, fila + 256), [1, 256]), speed: new o.Tensor('float32', new Float32Array([1]), [1]) });
    return { muestras: r[s.outputNames[0]!]!.data as Float32Array, hz: 24_000 };
  };
}

/** Lo que cada pedazo del latente vale en muestras (512 × 6), sus canales (24 × 6) y la frecuencia, según el tts.json del modelo. */
const TROZO = 3072, CANALES = 144, HZ = 44_100, VOCES = 10, TTL = 50 * 256, DP = 8 * 16;
/** Ruido normal repetible: la misma frase suena igual siempre. */
function ruido(n: number): Float32Array<ArrayBuffer> {
  let x = 20261226;
  const azar = () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Float32Array.from({ length: n }, () => Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar()));
}

async function supertonic(o: Ort, leer: Leer, pasos: number): Promise<Decir> {
  const ses = async (n: string) => o.InferenceSession.create(await leer(`supertonic/${n}`));
  const dur = await ses('duration_predictor'), enc = await ses('text_encoder'), est = await ses('vector_estimator'), voc = await ses('vocoder');
  const letras = await leer('supertonic/unicode_indexer').then((b) => new Int32Array(b.buffer, b.byteOffset, b.byteLength >> 2)), estilos = floats(await leer('supertonic/voice'), 48);
  const f = (d: Float32Array, dims: number[]) => new o.Tensor('float32', d, dims);
  const correr = async (s: InferenceSession, e: Record<string, Tensor>) => (await s.run(e))[s.outputNames[0]!]!;
  return async (frase, voz) => {
    const n = lugar(voz), cuerpo = /[.!?…]$/.test(frase) ? frase : `${frase}.`;
    const ids = [...`<es>${cuerpo.normalize('NFKD')}</es>`].map((c) => letras[c.codePointAt(0)!] ?? -1).filter((x) => x >= 0);
    const text_ids = enteros(o, ids), text_mask = f(new Float32Array(ids.length).fill(1), [1, 1, ids.length]);
    const style_ttl = f(estilos.slice(n * TTL, (n + 1) * TTL), [1, 50, 256]), style_dp = f(estilos.slice(VOCES * TTL + n * DP, VOCES * TTL + (n + 1) * DP), [1, 8, 16]);
    const seg = ((await correr(dur, { text_ids, style_dp, text_mask })).data as Float32Array)[0]!, largo = Math.ceil((seg * HZ) / TROZO);
    const text_emb = await correr(enc, { text_ids, style_ttl, text_mask }), latent_mask = f(new Float32Array(largo).fill(1), [1, 1, largo]);
    let noisy_latent: Tensor = f(ruido(CANALES * largo), [1, CANALES, largo]);
    for (let k = 0; k < pasos; k++)
      noisy_latent = await correr(est, { noisy_latent, text_emb, style_ttl, latent_mask, text_mask, current_step: f(new Float32Array([k]), [1]), total_step: f(new Float32Array([pasos]), [1]) });
    const x = (await correr(voc, { latent: noisy_latent })).data as Float32Array;
    return { muestras: x.subarray(0, Math.min(x.length, Math.round(seg * HZ))), hz: HZ };
  };
}

/** `pasos`: a más pasos, mejor suena Supertonic y más tarda. */
export const montar = (o: Ort, m: ModeloGratis, leer: Leer, pasos: number) => (m === 'kokoro' ? kokoro(o, leer) : supertonic(o, leer, pasos));

/** Sin el silencio de las puntas, y con una pausa corta al final para unir frases. */
export function recortar({ muestras: m, hz }: Sonido, pausa = 0.22): Sonido {
  const TOPE = 0.006, margen = Math.round(hz * 0.03);
  let a = 0, b = m.length - 1;
  while (a < b && Math.abs(m[a]!) < TOPE) a++;
  while (b > a && Math.abs(m[b]!) < TOPE) b--;
  const x = m.subarray(Math.max(0, a - margen), Math.min(m.length, b + margen)), r = new Float32Array(x.length + Math.round(hz * pausa));
  r.set(x);
  return { muestras: r, hz };
}

export function aWav({ muestras: m, hz }: Sonido): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(44 + m.length * 2), d = new DataView(b.buffer), t = (en: number, s: string) => [...s].forEach((c, i) => d.setUint8(en + i, c.charCodeAt(0)));
  t(0, 'RIFF'); d.setUint32(4, 36 + m.length * 2, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, hz, true); d.setUint32(28, hz * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); t(36, 'data'); d.setUint32(40, m.length * 2, true);
  for (let i = 0; i < m.length; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, m[i]!)) * 32767, true);
  return b;
}

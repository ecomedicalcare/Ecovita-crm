import * as ort from 'onnxruntime-web/wasm';
import { VOCES_GRATIS, type ModeloGratis, type VozGratis } from '@ecovita/shared';
import { aWav, montar, recortar, type Decir } from './motor';

/**
 * eco-9 · Hace la voz gratuita fuera del hilo de la pantalla, para que nada se trabe. Baja el modelo una vez y lo guarda en el
 * navegador. El texto nunca sale del equipo.
 */
export type Encargo = { id: number; voz: VozGratis; frase: string | null } | { olvidar: true };
export interface Entrega { id: number; wav?: ArrayBuffer; segundos?: number; ms?: number; error?: string }
interface Indice { version: string; archivos: Record<string, { peso: number; trozos: number }> }

const RAIZ = '/voz/', PASOS_EN_VIVO = 5;
ort.env.wasm.numThreads = 1;
let indice: Promise<Indice> | null = null;
const verIndice = () => (indice ??= fetch(`${RAIZ}indice.json`).then((r) => { if (!r.ok) throw new Error('sin índice'); return r.json() as Promise<Indice>; }).catch((e) => { indice = null; throw e; }));

/** Lo bajado queda en la caché del navegador; al cambiar de versión se borra lo anterior. */
async function traer(url: string, version: string): Promise<Response> {
  const caja = 'caches' in self ? await caches.open(`eco-voz-${version}`).catch(() => null) : null, hay = await caja?.match(url);
  if (hay) return hay;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  await caja?.put(url, r.clone()).catch(() => undefined);
  return r;
}
async function leer(nombre: string): Promise<Uint8Array<ArrayBuffer>> {
  const { version, archivos } = await verIndice(), a = archivos[nombre];
  if (!a) throw new Error(`falta ${nombre}`);
  const todo = new Uint8Array(a.peso), partes = await Promise.all(Array.from({ length: a.trozos }, async (_, i) => new Uint8Array(await (await traer(`${RAIZ}${nombre}.${i}.bin`, version)).arrayBuffer())));
  let en = 0;
  for (const p of partes) { todo.set(p, en); en += p.length; }
  if (en !== a.peso) throw new Error(`${nombre} incompleto`);
  return todo;
}
async function limpiar() {
  if (!('caches' in self)) return;
  const { version } = await verIndice();
  for (const k of await caches.keys()) if (k.startsWith('eco-voz-') && k !== `eco-voz-${version}`) await caches.delete(k);
}

/** Un solo modelo en memoria a la vez: cada uno pesa más de 90 MB. */
let puesto: { modelo: ModeloGratis; decir: Promise<Decir> } | null = null;
function motorDe(voz: VozGratis): Promise<Decir> {
  const { modelo } = VOCES_GRATIS.find((v) => v.id === voz)!;
  if (puesto?.modelo !== modelo) {
    const decir = montar(ort, modelo, leer, PASOS_EN_VIVO), este = (puesto = { modelo, decir });
    decir.then(() => limpiar()).catch(() => { if (puesto === este) puesto = null; });
  }
  return puesto!.decir;
}

let cola: Exclude<Encargo, { olvidar: true }>[] = [], ocupado = false;
async function seguir() {
  if (ocupado) return;
  ocupado = true;
  for (let e = cola.shift(); e; e = cola.shift()) {
    const r: Entrega = { id: e.id };
    try {
      const decir = await motorDe(e.voz);
      if (e.frase !== null) {
        const t0 = performance.now(), s = recortar(await decir(e.frase, e.voz));
        r.ms = performance.now() - t0; r.segundos = s.muestras.length / s.hz; r.wav = aWav(s).buffer;
      }
    } catch (x) { r.error = x instanceof Error ? x.message : 'falló'; }
    postMessage(r, { transfer: r.wav ? [r.wav] : [] });
  }
  ocupado = false;
}
self.onmessage = ({ data: d }: MessageEvent<Encargo>) => {
  if ('olvidar' in d) { cola = cola.filter((x) => x.frase === null); return; }
  cola.push(d);
  void seguir();
};

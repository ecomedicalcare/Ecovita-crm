import * as ort from 'onnxruntime-web/wasm';
import { almacen } from '../voz/bajar';
import { montarOido, type Entender } from './motor';

/** eco-13 · Entiende lo que se dijo, fuera del hilo de la pantalla. El audio llega del micrófono, se convierte en texto aquí y se olvida. */
export interface EncargoOido { id: number; /** Mono a 16 kHz; `null` = solo dejar el modelo listo. */ muestras: Float32Array<ArrayBuffer> | null }
export type EntregaOido = { llego: number } | { id: number; texto?: string; error?: string };

const { leer, limpiar } = almacen('/oido/', 'eco-oido-');
ort.env.wasm.numThreads = 1;
let entender: Promise<Entender> | null = null;
const motor = () => (entender ??= montarOido(ort, (n) => leer(n, (b) => postMessage({ llego: b } satisfies EntregaOido)))
  .then((m) => { void limpiar().catch(() => undefined); return m; }).catch((e) => { entender = null; throw e; }));

let cola: Promise<void> = Promise.resolve();
self.onmessage = ({ data: { id, muestras } }: MessageEvent<EncargoOido>) => {
  cola = cola.then(async () => {
    let r: EntregaOido;
    try { const m = await motor(); r = { id, texto: muestras ? await m(muestras) : '' }; } catch (e) { r = { id, error: e instanceof Error ? e.message : 'falló' }; }
    postMessage(r);
  });
};

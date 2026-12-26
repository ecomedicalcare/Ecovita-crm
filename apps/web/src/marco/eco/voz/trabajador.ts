import * as ort from 'onnxruntime-web/wasm';
import { VOCES_GRATIS, type ModeloGratis, type VozGratis } from '@ecovita/shared';
import { almacen } from './bajar';
import { aWav, montar, recortar, type Decir } from './motor';

/**
 * eco-9 · Hace la voz gratuita fuera del hilo de la pantalla, para que nada se trabe. Baja el modelo una vez y lo guarda en el
 * navegador. El texto nunca sale del equipo.
 */
export type Encargo = { id: number; voz: VozGratis; frase: string | null } | { olvidar: true };
export interface Entrega { id: number; wav?: ArrayBuffer; segundos?: number; ms?: number; error?: string }

const PASOS_EN_VIVO = 5, { leer, limpiar } = almacen('/voz/', 'eco-voz-');
ort.env.wasm.numThreads = 1;

/** Un solo modelo en memoria a la vez: cada uno pesa más de 90 MB. */
let puesto: { modelo: ModeloGratis; decir: Promise<Decir> } | null = null;
function motorDe(voz: VozGratis): Promise<Decir> {
  const { modelo } = VOCES_GRATIS.find((v) => v.id === voz)!;
  if (puesto?.modelo !== modelo) {
    const decir = montar(ort, modelo, (n) => leer(n), PASOS_EN_VIVO), este = (puesto = { modelo, decir });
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

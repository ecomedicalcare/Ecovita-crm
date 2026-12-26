import { useSyncExternalStore } from 'react';
import { almacen } from '../voz/bajar';
import type { EncargoOido, EntregaOido } from './trabajador';

/** eco-13 (Carlos, 26-dic-2026) · Lo que oye Eco, del lado de la pantalla: bajar el modelo una vez y pedirle el texto de lo que se dijo. */
const TARDA_MS = 60_000, OCIOSO_MS = 3 * 60_000;
let obrero: Worker | null = null, siguiente = 0, ocio: ReturnType<typeof setTimeout> | undefined;
const esperan = new Map<number, { bien: (t: string) => void; mal: (e: Error) => void }>();

/** Lo que falta por bajar sigue aunque se cierre a Eco: por eso vive aquí y no en la pantalla. */
interface Carga { bajando: boolean; /** De 0 a 1. */ van: number }
let carga: Carga = { bajando: false, van: 0 };
const miran = new Set<() => void>();
const poner = (c: Carga) => { carga = c; miran.forEach((f) => f()); };
export const useCarga = () => useSyncExternalStore((f) => { miran.add(f); return () => void miran.delete(f); }, () => carga);

/** `listo`: ya está en memoria. `guardado`: quedó en el navegador; si no, no se suelta, para no volver a bajarlo. */
let bytes = 0, peso = 0, listo = false, guardado = true;
function apagar(motivo: string) {
  clearTimeout(ocio);
  obrero?.terminate(); obrero = null; listo = false;
  esperan.forEach((x) => x.mal(new Error(motivo))); esperan.clear();
}
function encargar(muestras: EncargoOido['muestras'], tope?: number): Promise<string> {
  clearTimeout(ocio);
  if (!obrero) {
    obrero = new Worker(new URL('./trabajador.ts', import.meta.url), { type: 'module', name: 'oido-de-eco' });
    obrero.onmessage = ({ data }: MessageEvent<EntregaOido>) => {
      if ('llego' in data) {
        bytes += data.llego;
        const van = peso ? Math.min(1, Math.floor((bytes / peso) * 100) / 100) : 0;
        if (carga.bajando && van !== carga.van) poner({ bajando: true, van });
        return;
      }
      const x = esperan.get(data.id);
      esperan.delete(data.id);
      // Ocupa memoria: si no se le habla en un rato, se suelta. Volver a montarlo toma un segundo
      if (!esperan.size && guardado) ocio = setTimeout(() => apagar('ocioso'), OCIOSO_MS);
      if (data.error) x?.mal(new Error(data.error)); else x?.bien(data.texto ?? '');
    };
    obrero.onerror = () => apagar('se detuvo');
  }
  const id = ++siguiente, w = obrero;
  return new Promise((bien, mal) => {
    esperan.set(id, { bien, mal });
    if (tope) setTimeout(() => { if (esperan.has(id)) apagar('tarda'); }, tope);
    w.postMessage({ id, muestras } satisfies EncargoOido, muestras ? [muestras.buffer] : []);
  });
}

/** Con estas piezas funciona; en un equipo de menos de 3 GB de memoria no cabe. */
export const puedeOir = () => typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && typeof MediaRecorder !== 'undefined'
  && !!navigator.mediaDevices?.getUserMedia && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) > 2;

const { estado } = almacen('/oido/', 'eco-oido-');
/** ¿Hay que bajarlo? Devuelve los MB, o 0 si ya está en este equipo. */
export async function faltaBajar(): Promise<number> {
  if (listo) return 0;
  const e = await estado();
  peso = e.peso;
  return e.listo ? 0 : Math.round(e.peso / 1e6);
}
/** Lo baja (si falta) y lo deja listo en memoria. Devuelve si quedó guardado para la próxima vez. */
export async function preparar(): Promise<boolean> {
  bytes = 0; poner({ bajando: true, van: 0 });
  try {
    await encargar(null);
    guardado = (await estado()).listo; listo = true;
    if (!guardado) clearTimeout(ocio);
    return guardado;
  } finally { poner({ bajando: false, van: 0 }); }
}
export const dejarDeBajar = () => { if (carga.bajando) apagar('cancelado'); };
export const calentarOido = () => void encargar(null).catch(() => undefined);
/** A veces separa lo que va junto: «recuerda me llamar», «agenda le una sonografía». */
export const juntar = (t: string) => t.replace(/(?<!\p{L})(recuerda|recuérda|acuerda|agenda|agénda|crea|anota|apunta) (me|le)(?!\p{L})/giu, '$1$2');
export const entender = async (muestras: Float32Array<ArrayBuffer>) => juntar(await encargar(muestras, TARDA_MS));

import { ErrorApi, api } from '../../../lib/api';
import { hayDictado } from '../../../lib/dictado';
import { ECO_OIDO, type LoOido } from '@ecovita/shared';

/**
 * Lo que oye Eco (Carlos, 1-ene-2027), sin descargar nada: `nube` graba y ElevenLabs lo pasa a texto; `dictado` es el del navegador,
 * sin costo. Sin clave, sin minutos o si ElevenLabs falla, sigue el dictado.
 */
export type ModoOido = 'nube' | 'dictado';
const DESCANSO_MS = 10 * 60_000;
let cayo = -Infinity;
const puedeGrabar = () => typeof MediaRecorder !== 'undefined' && typeof AudioContext !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/** Después de una falla, diez minutos con el dictado antes de volver a probar. */
export function modoOido(nube: boolean): ModoOido | null {
  const graba = nube && puedeGrabar(), dicta = hayDictado();
  return graba && !(dicta && performance.now() - cayo < DESCANSO_MS) ? 'nube' : dicta ? 'dictado' : null;
}

/** Ir muy rápido, hablar de más o no dar permiso no es una falla: el dictado haría lo mismo. */
const NO_ES_FALLA = ['limite', 'oido_largo', 'NotAllowedError', 'NotFoundError', 'NotReadableError'];
export function anotarFalla(e: unknown) {
  if (!NO_ES_FALLA.includes((e instanceof ErrorApi ? e.codigo : (e as { name?: string }).name) ?? '')) cayo = performance.now();
}

/** De -1…1 a 16 bits, que es como lo lee la API. */
export function aPcm(muestras: Float32Array): Int16Array<ArrayBuffer> {
  const s = new Int16Array(muestras.length);
  for (let i = 0; i < s.length; i++) s[i] = Math.round(Math.max(-1, Math.min(1, muestras[i]!)) * 32767);
  return s;
}
/** A veces separa lo que va junto: «recuerda me llamar», «agenda le una sonografía». */
export const juntar = (t: string) => t.replace(/(?<!\p{L})(recuerda|recuérda|acuerda|agenda|agénda|crea|anota|apunta) (me|le)(?!\p{L})/giu, '$1$2');

export async function entender(muestras: Float32Array): Promise<string> {
  const f = new FormData();
  f.set('audio', new Blob([aPcm(muestras.subarray(0, ECO_OIDO.segundos * ECO_OIDO.hz))], { type: 'application/octet-stream' }), 'voz.pcm');
  return juntar((await api<LoOido>('/api/eco/oir', { method: 'POST', body: f, signal: AbortSignal.timeout(25_000) })).texto);
}

/** El modelo de 77 MB que se descargaba antes ya no se usa: se le devuelve el espacio al equipo. */
export async function borrarLoViejo() {
  if (!('caches' in self)) return;
  for (const k of await caches.keys()) if (k.startsWith('eco-oido-')) await caches.delete(k);
}

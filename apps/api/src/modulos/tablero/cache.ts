import type { BloqueDash } from '@ecovita/shared';
import { resumenError } from '@/lib/http';

/**
 * Caché corta por bloque y tope de tiempo (plan del Dashboard §4 · auditoría final D1/D5).
 * - Los datos del tablero no dependen del usuario (los permisos se revisan ANTES de leer el caché), así que la clave es
 *   el bloque + el período: 60 s si el período incluye hoy, 10 min si ya cerró.
 * - Cada bloque tiene su tope: si tarda más o falla, sale `{ ok: false }` y los demás se ven (nada de carga infinita).
 * Es memoria del proceso: con varias instancias cada una guarda la suya, lo que basta para 60 s.
 */
const guardado = new Map<string, { hasta: number; v: unknown }>();
/** Peticiones en vuelo: varias pantallas a la vez comparten un mismo cálculo. */
const enVuelo = new Map<string, Promise<unknown>>();
const MAX = 300;

export function ttl(hastaCalc: string, hoy: string) { return hastaCalc >= hoy ? 60_000 : 600_000; }

/** `guardar` decide si el resultado entra al caché (un módulo que falló no se guarda: se reintenta en la próxima). */
export async function enCache<T>(clave: string, ms: number, fn: () => Promise<T>, guardar: (v: T) => boolean = () => true): Promise<T> {
  const g = guardado.get(clave);
  if (g && g.hasta > Date.now()) return g.v as T;
  const vuelo = enVuelo.get(clave);
  if (vuelo) return vuelo as Promise<T>;
  const p = fn().then((v) => {
    if (guardar(v)) {
      if (guardado.size >= MAX) guardado.delete(guardado.keys().next().value as string);
      guardado.set(clave, { hasta: Date.now() + ms, v });
    }
    return v;
  }).finally(() => enVuelo.delete(clave));
  enVuelo.set(clave, p);
  return p;
}

/** Corre un bloque con su tope; nunca lanza: devuelve el bloque listo o el error (y cuánto tardó, para Server-Timing). */
export async function bloque<T>(fn: () => Promise<T>, topeMs = 8000): Promise<BloqueDash<T>> {
  const t0 = performance.now();
  let reloj: ReturnType<typeof setTimeout> | undefined;
  try {
    const tope = new Promise<never>((_, no) => { reloj = setTimeout(() => no(new Error('tardó demasiado')), topeMs); });
    const d = await Promise.race([fn(), tope]);
    return { ok: true, d, ms: Math.round(performance.now() - t0) };
  } catch (e) {
    const msg = e instanceof Error && e.message === 'tardó demasiado' ? 'El servidor tardó en responder. Espera un momento y toca «Reintentar».' : 'No se pudo calcular este bloque. Toca «Reintentar».';
    if (!(e instanceof Error && e.message === 'tardó demasiado')) console.error('[dashboard] bloque', resumenError(e));
    return { ok: false, error: msg, ms: Math.round(performance.now() - t0) };
  } finally {
    clearTimeout(reloj);
  }
}

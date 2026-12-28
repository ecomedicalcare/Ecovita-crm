/**
 * eco-17 (Carlos, 28-dic-2026: «cuando hablaba, el asistente iba escribiendo lo que iba hablando») · Por qué parte del texto va la
 * voz, de 0 a 1, para escribirlo a su paso. `null` = todavía no suena.
 */
let donde: (() => number) | null = null;
export const avance = (): number | null => (donde ? Math.max(0, Math.min(1, donde())) : null);
export const sinAvance = () => { donde = null; };

/** Un audio que dice el tramo `de`–`a` del texto. */
export const seguirAudio = (el: HTMLAudioElement, de = 0, a = 1) => { donde = () => de + (a - de) * (el.duration > 0 ? el.currentTime / el.duration : 0); };

/** Letras por segundo de una voz normal: la del equipo no siempre dice por dónde va. */
const LETRAS = 15;
export function seguirEquipo(largo: number, velocidad: number) {
  const t0 = performance.now();
  donde = () => ((performance.now() - t0) / 1000) * LETRAS * velocidad / Math.max(1, largo);
  /** La palabra que acaba de empezar: desde ahí se corrige la cuenta. */
  return (letra: number) => { const t = performance.now(); donde = () => (letra + 1 + Math.min(12, ((performance.now() - t) / 1000) * LETRAS * velocidad)) / Math.max(1, largo); };
}

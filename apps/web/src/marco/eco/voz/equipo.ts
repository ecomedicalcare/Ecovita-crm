import { seguirEquipo } from './avance';
import { hablaEquipo } from './medidor';

/**
 * La voz que ya trae el equipo (eco-1b), sin costo. Solo se usan las instaladas (`localService`): las otras mandarían el texto a
 * un servicio de fuera, y nada de Ecognia sale de Ecognia sin que se haya elegido.
 */
const hay = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
const PREFERIDAS = ['es-DO', 'es-US', 'es-MX', 'es-419', 'es-CO', 'es-PR', 'es-ES'];
const rango = (v: SpeechSynthesisVoice) => { const i = PREFERIDAS.indexOf(v.lang.replace('_', '-')); return i < 0 ? PREFERIDAS.length : i; };

export function vozLocal(): SpeechSynthesisVoice | null {
  if (!hay()) return null;
  return speechSynthesis.getVoices().filter((v) => v.localService && /^es([-_]|$)/i.test(v.lang)).sort((a, b) => rango(a) - rango(b))[0] ?? null;
}
export const callarEquipo = () => { if (hay()) speechSynthesis.cancel(); };

/** Devuelve si el equipo pudo leerlo. Al callarla también termina. */
export function leerEquipo(texto: string, velocidad: number): Promise<boolean> {
  const v = vozLocal();
  if (!v) return Promise.resolve(false);
  callarEquipo();
  return new Promise((r) => {
    const u = new SpeechSynthesisUtterance(texto);
    u.voice = v; u.lang = v.lang; u.rate = velocidad;
    u.onstart = () => { hablaEquipo(); const va = seguirEquipo(texto.length, velocidad); u.onboundary = (e) => va(e.charIndex); };
    u.onend = () => r(true);
    u.onerror = (e) => r(e.error === 'canceled' || e.error === 'interrupted');
    speechSynthesis.speak(u);
  });
}

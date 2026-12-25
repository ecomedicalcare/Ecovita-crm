/**
 * La voz de Eco (eco-1b): la que ya trae el equipo, sin costo. Solo se usan las voces instaladas (`localService`): las
 * otras mandarían el texto a un servicio de fuera, y nada de Ecognia sale de Ecognia.
 */
const hay = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
const PREFERIDAS = ['es-DO', 'es-US', 'es-MX', 'es-419', 'es-CO', 'es-PR', 'es-ES'];
const rango = (v: SpeechSynthesisVoice) => { const i = PREFERIDAS.indexOf(v.lang.replace('_', '-')); return i < 0 ? PREFERIDAS.length : i; };

export function vozLocal(): SpeechSynthesisVoice | null {
  if (!hay()) return null;
  return speechSynthesis.getVoices().filter((v) => v.localService && /^es([-_]|$)/i.test(v.lang)).sort((a, b) => rango(a) - rango(b))[0] ?? null;
}
export const callar = () => { if (hay()) speechSynthesis.cancel(); };

/** Lee un texto; `alAcabar` se llama siempre, también si el equipo no pudo. */
export function leer(texto: string, alAcabar: () => void) {
  const v = vozLocal();
  if (!v) return alAcabar();
  callar();
  const u = new SpeechSynthesisUtterance(texto);
  u.voice = v; u.lang = v.lang; u.onend = u.onerror = alAcabar;
  speechSynthesis.speak(u);
}

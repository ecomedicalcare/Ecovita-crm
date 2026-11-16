import type { LlamadoTv, OpcionesTv } from '@ecovita/shared';

/**
 * Timbre y voz de la pantalla de turnos (agenda-tv.php): tres notas ascendentes que se oyen en toda la sala y la mejor
 * voz en español disponible (dominicana → latina → España). El navegador exige un gesto (toque u «OK» del control)
 * antes de sonar: `activar()` lo aprovecha y desbloquea también la voz en Safari / iPad.
 */
const hayVoz = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let ctx: AudioContext | null = null;
let voz: SpeechSynthesisVoice | null = null;

function elegirVoz(): SpeechSynthesisVoice | null {
  if (!hayVoz) return null;
  const vs = speechSynthesis.getVoices().filter((v) => /^es([-_]|$)/i.test(v.lang));
  if (!vs.length) return null;
  const pref = ['es-DO', 'es-US', 'es-MX', 'es-419', 'es-CO', 'es-PR', 'es-ES'];
  const rango = (v: SpeechSynthesisVoice) => { const i = pref.indexOf(v.lang.replace('_', '-')); return i < 0 ? 99 : i; };
  const nat = (v: SpeechSynthesisVoice) => (/google|natural|online|neural/i.test(v.name) ? 0 : 1);
  return [...vs].sort((a, b) => rango(a) - rango(b) || nat(a) - nat(b))[0] ?? null;
}

export function prepararVoz(alCambiar: () => void) {
  if (!hayVoz) return;
  voz = elegirVoz();
  speechSynthesis.onvoiceschanged = () => { voz = elegirVoz(); alCambiar(); };
}

export function activar() {
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new C();
    void ctx.resume();
  } catch { /* sin audio */ }
  if (hayVoz) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* sin voz */ } }
}

export function ding() {
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    for (const [f, d] of [[784, 0], [1047, 0.22], [1319, 0.44]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t0 = t + d;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + 0.95);
    }
  } catch { /* sin audio */ }
}

/** Dice un texto y espera a que termine (con tope: algunos TV nunca avisan el final). */
export function decir(txt: string, vel: number): Promise<void> {
  return new Promise((listo) => {
    if (!hayVoz || !txt) { listo(); return; }
    try {
      speechSynthesis.cancel(); speechSynthesis.resume?.();
      const u = new SpeechSynthesisUtterance(txt);
      if (voz) { u.voice = voz; u.lang = voz.lang; } else u.lang = 'es-US';
      u.rate = vel || 0.9; u.pitch = 1; u.volume = 1;
      let fin = false;
      const hecho = () => { if (fin) return; fin = true; clearTimeout(tope); listo(); };
      const tope = setTimeout(hecho, 2500 + txt.length * 110);
      u.onend = hecho; u.onerror = hecho;
      speechSynthesis.speak(u);
    } catch { listo(); }
  });
}

/** Texto del anuncio según Configuraciones: {turno} {nombre} {medico} {estudio}; limpia lo que quedó vacío. */
export function textoAnuncio(it: LlamadoTv, o: OpcionesTv): string {
  if (it.prueba) return 'Prueba de sonido de la pantalla de turnos. Si escucha este mensaje, la voz funciona correctamente.';
  return (o.vozTexto || 'Turno {turno}. {nombre}. Favor pasar con {medico}.')
    .replace(/\{turno\}/g, String(it.n || ''))
    .replace(/\{nombre\}/g, o.nombreModo === 'iniciales' ? '' : it.nombre ?? '')
    .replace(/\{medico\}/g, it.medicoVoz ?? '')
    .replace(/\{estudio\}/g, it.estudio ?? '')
    .replace(/\s+(con|a|al|donde|de)\s*(?=[.,;:!?]|$)/gi, '')
    .replace(/\s*([.,;:])\s*(?=[.,;:])/g, '')
    .replace(/\s{2,}/g, ' ').replace(/^[\s.,;:]+/, '').trim();
}

/** Estado del audio para el pie: «Voz: es-US», «Timbre activo», «Sonido sin activar · toque la pantalla». */
export function textoAudio(o: OpcionesTv, ok: boolean): string {
  if (!ok) return 'Sonido sin activar · toque la pantalla';
  if (!o.voz) return 'Timbre activo';
  if (!hayVoz) return 'Este navegador no tiene voz: solo timbre';
  return voz ? `Voz: ${voz.lang}` : 'Voz del navegador';
}

export const espera = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });

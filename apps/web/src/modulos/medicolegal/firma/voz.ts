/** Lectura en voz alta del modo paciente (DlfKiosco · voz): bloque por bloque, resaltado y centrado. */
let activa = false;
const vozEs = () => { const vs = window.speechSynthesis?.getVoices() ?? []; return vs.find((v) => /^es[-_](DO|US|MX|419)/i.test(v.lang)) || vs.find((v) => /^es/i.test(v.lang)) || null; };
export const hayVoz = () => typeof window !== 'undefined' && !!window.speechSynthesis;
export function pararVoz(raiz: HTMLElement | null) {
  window.speechSynthesis?.cancel(); activa = false;
  raiz?.querySelectorAll('.is-voz').forEach((n) => n.classList.remove('is-voz'));
}
export function leer(doc: HTMLElement, alTerminar: () => void, reducido: boolean) {
  const bloques = [...doc.querySelectorAll<HTMLElement>('p, li, h1, h2, h3, h4')].filter((n) => n.textContent?.trim() && !n.querySelector('p, li'));
  if (!bloques.length) return false;
  const v = vozEs(); let i = 0; activa = true;
  const sig = () => {
    if (!activa) return;
    doc.querySelectorAll('.is-voz').forEach((n) => n.classList.remove('is-voz'));
    if (i >= bloques.length) { activa = false; alTerminar(); return; }
    const n = bloques[i++]!; n.classList.add('is-voz'); n.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'center' });
    const u = new SpeechSynthesisUtterance(n.textContent!.trim()); u.lang = v ? v.lang : 'es-DO'; if (v) u.voice = v; u.rate = 0.95;
    u.onend = sig; u.onerror = () => { activa = false; alTerminar(); };
    window.speechSynthesis.speak(u);
  };
  sig(); return true;
}

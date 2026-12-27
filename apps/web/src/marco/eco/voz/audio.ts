import { acabaSonido, seguirSonido } from './medidor';

/** Un solo reproductor para todo lo que Eco dice: el que se desbloquea con el toque que enciende la voz (Safari lo exige). */
let el: HTMLAudioElement | null = null, soltar: (() => void) | null = null;
const reproductor = () => (el ??= new Audio());
/** Un silencio de una muestra. */
const NADA = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

export function desbloquear() {
  const a = reproductor();
  if (!a.paused) return;
  a.src = NADA;
  void a.play().catch(() => undefined);
}
export function pararAudio() {
  el?.pause();
  soltar?.();
}
/** Suena hasta el final. `false` si el navegador no pudo; también termina si lo paran. */
export function sonar(fuente: Blob | string, velocidad: number): Promise<boolean> {
  pararAudio();
  const a = reproductor(), url = typeof fuente === 'string' ? fuente : URL.createObjectURL(fuente);
  return new Promise((listo) => {
    const fin = (bien: boolean) => {
      if (soltar !== parar) return;
      soltar = a.onended = a.onerror = null;
      acabaSonido();
      if (url !== fuente) URL.revokeObjectURL(url);
      listo(bien);
    };
    const parar = () => fin(true);
    soltar = parar;
    a.onended = () => fin(true);
    a.onerror = () => fin(false);
    a.src = url;
    a.playbackRate = velocidad;
    void seguirSonido(a, fuente);
    a.play().catch(() => fin(false));
  });
}

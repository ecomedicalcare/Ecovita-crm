/// <reference lib="webworker" />
/**
 * Worker de la red neuronal (ui-6a): dibuja sobre el OffscreenCanvas que le pasa el hilo principal, así la red no
 * compite con la página al cambiar de módulo, desplazar o escribir. El hilo principal le avisa el tamaño, los colores,
 * el pulso de entrada y cuándo pausar (pestaña oculta, movimiento apagado o una ventana emergente abierta).
 */
import { crearRed, type Red, type Rgb } from './dibujo';

export type MensajeRed =
  | { tipo: 'iniciar'; lienzo: OffscreenCanvas; w: number; h: number; dpr: number; chico: boolean }
  | { tipo: 'medir'; w: number; h: number; dpr: number }
  | { tipo: 'color'; a: Rgb; b: Rgb; base: number }
  | { tipo: 'pulso'; x: number; y: number }
  | { tipo: 'pausa'; si: boolean };

let red: Red | null = null;
let pausa = false, vivo = false;
// requestAnimationFrame existe en los workers de Chrome, Firefox y Safari 16.4+; si no, un reloj de 16 ms
const siguiente: (f: (t: number) => void) => void =
  typeof self.requestAnimationFrame === 'function' ? (f) => void self.requestAnimationFrame(f) : (f) => void setTimeout(() => f(performance.now()), 16);

const bucle = (t: number) => {
  if (pausa || !red) { vivo = false; return; }
  red.cuadro(t);
  siguiente(bucle);
};
const arrancar = () => { if (!vivo && !pausa && red) { vivo = true; siguiente(bucle); } };

self.onmessage = (e: MessageEvent<MensajeRed>) => {
  const m = e.data;
  if (m.tipo === 'iniciar') {
    const ctx = m.lienzo.getContext('2d');
    if (!ctx) return;
    red = crearRed(ctx, m.chico);
    red.medir(m.w, m.h, m.dpr);
  } else if (m.tipo === 'medir') red?.medir(m.w, m.h, m.dpr);
  else if (m.tipo === 'color') red?.color(m.a, m.b, m.base);
  else if (m.tipo === 'pulso') red?.pulso(m.x, m.y);
  else pausa = m.si;
  arrancar();
};

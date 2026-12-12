import { crearRed, type Rgb } from './red/dibujo';
import type { MensajeRed } from './red/red.worker';

/**
 * «Red neuronal Ecognia» (docs/plan-identidad-ecognia.md §5, propuesta A; Carlos, 8-dic-2026): constelación de nodos
 * que derivan despacio, unidos a sus 3 vecinos más cercanos con hilos en el degradado de la paleta; cada nodo lleva un
 * halo suave y, de vez en cuando, un pulso recorre varios hilos seguidos, como un pensamiento. Al entrar al sistema
 * (marco/entrada.ts) llega el evento «eco:pulso» con el punto de la «i» de Ecognia: desde ahí sale una onda que enciende
 * los nodos a su paso y dispara pulsos por toda la red.
 * ui-6a (plan de rendimiento, fase 3): se dibuja en un worker sobre un OffscreenCanvas (red/red.worker.ts); sin él, aquí
 * mismo como antes. Sigue en movimiento al cambiar de módulo, desplazar o escribir. Se pausa con una ventana emergente
 * abierta (Carlos), con la pestaña oculta, con «Movimiento» o la corriente apagados y con «reducir movimiento».
 * Colores: los de la corriente si el usuario eligió uno (Personalizar); si no, los de la paleta.
 */
export const EVENTO_PULSO = 'eco:pulso';
const VENTANA = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]';

/** Cualquier color CSS → [r, g, b] (el navegador lo normaliza). */
function rgb(c: string): Rgb {
  const cx = document.createElement('canvas').getContext('2d');
  if (!cx) return [100, 116, 139];
  cx.fillStyle = c;
  const v = cx.fillStyle;
  if (v.startsWith('#')) { const n = parseInt(v.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  const m = v.match(/[\d.]+/g) ?? ['100', '116', '139'];
  return [Number(m[0]), Number(m[1]), Number(m[2])];
}

export function neuronal(cv: HTMLCanvasElement): () => void {
  const H = document.documentElement, chico = window.innerWidth < 700;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const quieto = () => document.hidden || H.dataset.motion === 'off' || H.dataset.current === 'off'
    || matchMedia('(prefers-reduced-motion: reduce)').matches || !!document.querySelector(VENTANA);
  const colores = () => {
    const oscuro = H.dataset.theme === 'dark', propio = H.hasAttribute(oscuro ? 'data-cur-d' : 'data-cur-l');
    const s = getComputedStyle(propio ? cv : H), v = (k: string) => s.getPropertyValue(k).trim();
    const [a, b] = propio ? [v('--cur-a'), v('--cur-b')] : oscuro ? [v('--eco-acc'), v('--eco-acc2')] : [v('--eco-g1'), v('--eco-g2')];
    return { a: rgb(a || '#0d9488'), b: rgb(b || '#4f46e5'), base: oscuro ? 1 : 0.6 };
  };

  // Con worker: el hilo principal solo le cuenta lo que pasa
  let enviar: ((m: MensajeRed, tr?: Transferable[]) => void) | null = null;
  let worker: Worker | null = null;
  if ('transferControlToOffscreen' in cv && typeof Worker === 'function') {
    try {
      worker = new Worker(new URL('./red/red.worker.ts', import.meta.url), { type: 'module' });
      const w = worker;
      enviar = (m, tr = []) => w.postMessage(m, tr);
      const lienzo = cv.transferControlToOffscreen();
      enviar({ tipo: 'iniciar', lienzo, w: cv.clientWidth, h: cv.clientHeight, dpr, chico }, [lienzo]);
    } catch { worker?.terminate(); worker = null; enviar = null; }
  }
  // Sin worker: el mismo dibujo aquí
  const ctx = enviar ? null : cv.getContext('2d');
  const local = ctx ? crearRed(ctx, chico) : null;
  if (!enviar && !local) return () => undefined;

  const medir = () => (enviar ? enviar({ tipo: 'medir', w: cv.clientWidth, h: cv.clientHeight, dpr }) : local?.medir(cv.clientWidth, cv.clientHeight, dpr));
  const pintarColor = () => { const c = colores(); if (enviar) enviar({ tipo: 'color', ...c }); else local?.color(c.a, c.b, c.base); };
  const alPulso = (e: Event) => {
    const d = (e as CustomEvent<{ x: number; y: number }>).detail;
    if (!d || quieto()) return;
    if (enviar) enviar({ tipo: 'pulso', x: d.x, y: d.y }); else local?.pulso(d.x, d.y);
  };
  // Pausa: se revisa 4 veces por segundo y al cambiar la visibilidad (barato: un querySelector)
  let pausado = false;
  const revisar = () => { const q = quieto(); if (q !== pausado) { pausado = q; enviar?.({ tipo: 'pausa', si: q }); } };
  let raf = 0;
  const paso = (t: number) => { raf = requestAnimationFrame(paso); if (!pausado && local) local.cuadro(t); };

  if (!enviar) medir();
  pintarColor(); revisar();
  const reloj = window.setInterval(revisar, 250);
  // Los colores cambian con el tema o Personalizar; se releen cada 3 s como antes (cada 90 cuadros)
  const relojColor = window.setInterval(pintarColor, 3000);
  window.addEventListener('resize', medir); window.addEventListener(EVENTO_PULSO, alPulso); window.addEventListener('crm:preferencias', pintarColor);
  document.addEventListener('visibilitychange', revisar);
  if (local) raf = requestAnimationFrame(paso);
  return () => {
    cancelAnimationFrame(raf); window.clearInterval(reloj); window.clearInterval(relojColor); worker?.terminate();
    window.removeEventListener('resize', medir); window.removeEventListener(EVENTO_PULSO, alPulso); window.removeEventListener('crm:preferencias', pintarColor);
    document.removeEventListener('visibilitychange', revisar);
  };
}

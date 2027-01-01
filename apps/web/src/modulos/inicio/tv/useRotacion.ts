import { useEffect, useRef, useState, type PointerEvent } from 'react';

/**
 * Rotación del Panel TV (dash-6; mejorada el 1-ene-2027): cambia de tarjeta cada 15 s, se pausa con un toque en
 * «Pausar» o la barra espaciadora, las flechas van y vuelven, los puntos llevan a una tarjeta y en táctil se desliza
 * el dedo a los lados. Sin rotación con «reducir movimiento» del sistema o de Personalizar (data-motion="off").
 */
export const ROTA_MS = 15_000;
export const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';

export function useRotacion(n: number) {
  const [i, setI] = useState(0), [pausa, setPausa] = useState(false);
  // Cada cambio reinicia la cuenta de los 15 s (también al ir a mano): así la raya del punto dice lo que falta
  const [vuelta, setVuelta] = useState(0);
  const ir = (f: (x: number) => number) => { setI((x) => f(x)); setVuelta((v) => v + 1); };
  const rota = n > 1 && !sinMovimiento(), quieto = pausa || !rota;
  // Al reanudar, la cuenta vuelve a empezar (la raya del punto también): así nunca dice un tiempo que no es
  const alternarPausa = () => setPausa((p) => { if (p) setVuelta((v) => v + 1); return !p; });
  useEffect(() => {
    if (quieto) return;
    const id = window.setTimeout(() => ir((x) => x + 1), ROTA_MS);
    return () => window.clearTimeout(id);
  }, [quieto, vuelta]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Las flechas dentro de una gráfica recorren sus barras: no cambian de tarjeta
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest('.ck-barras, .ck-calor, .ck-grafbarras, button'))) return;
      if (e.key === ' ') { e.preventDefault(); alternarPausa(); }
      if (e.key === 'ArrowRight') ir((x) => x + 1);
      if (e.key === 'ArrowLeft') ir((x) => x + 1000 - 1);
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, []);
  // Deslizar con el dedo: más de 60 px a un lado y más de lado que de arriba abajo
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const gestos = {
    onPointerDown: (e: PointerEvent) => { if (e.pointerType !== 'mouse') inicio.current = { x: e.clientX, y: e.clientY }; },
    onPointerUp: (e: PointerEvent) => {
      const s = inicio.current; inicio.current = null;
      if (!s) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) ir((x) => x + (dx < 0 ? 1 : 1000 - 1));
    },
  };
  return { actual: n ? i % n : 0, vuelta, pausa, alternarPausa, rota, irA: (j: number) => ir(() => j), gestos };
}

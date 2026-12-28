import { useCallback, useRef, useState } from 'react';

/**
 * Ancho real de una caja, con ref de callback: si la caja cambia de elemento (gráfica ↔ tabla, 2D ↔ 3D), se vuelve a
 * observar el nuevo y la gráfica sigue ajustándose.
 * La primera medida llega enseguida; las siguientes esperan 150 ms quietas (28-dic-2026): al abrir o cerrar el menú
 * lateral el ancho cambia en cada cuadro de la transición y cada gráfica SVG se volvía a dibujar en todos ellos.
 */
const ESPERA_MS = 150;
export function useAncho<T extends Element>(): [(el: T | null) => void, number] {
  const [ancho, setAncho] = useState(0);
  const ro = useRef<ResizeObserver | null>(null), reloj = useRef(0);
  const ref = useCallback((el: T | null) => {
    ro.current?.disconnect();
    ro.current = null;
    window.clearTimeout(reloj.current);
    if (!el) return;
    let primera = true;
    ro.current = new ResizeObserver(([e]) => {
      const w = Math.round(e?.contentRect.width ?? 0);
      window.clearTimeout(reloj.current);
      if (primera || w === 0) { primera = w === 0; setAncho(w); return; }
      reloj.current = window.setTimeout(() => setAncho(w), ESPERA_MS);
    });
    ro.current.observe(el);
  }, []);
  return [ref, ancho];
}

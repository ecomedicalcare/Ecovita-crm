import { useCallback, useRef, useState } from 'react';

/**
 * Ancho real de una caja, con ref de callback: si la caja cambia de elemento (gráfica ↔ tabla, 2D ↔ 3D), se vuelve a
 * observar el nuevo y la gráfica sigue ajustándose.
 */
export function useAncho<T extends Element>(): [(el: T | null) => void, number] {
  const [ancho, setAncho] = useState(0);
  const ro = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: T | null) => {
    ro.current?.disconnect();
    ro.current = null;
    if (!el) return;
    ro.current = new ResizeObserver(([e]) => setAncho(Math.round(e?.contentRect.width ?? 0)));
    ro.current.observe(el);
  }, []);
  return [ref, ancho];
}

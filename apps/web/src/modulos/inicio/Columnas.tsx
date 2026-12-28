import { useLayoutEffect, useRef, type ReactElement } from 'react';

/**
 * Columnas de 20 rem (como `columns-xs`) con tarjetas de alto distinto y sin huecos, armadas con una cuadrícula.
 * Las columnas de CSS (multicolumna) obligan al navegador a repartir y equilibrar todo de nuevo con cada cambio de
 * ancho: en el Dashboard eran el 90 % del costo de abrir o cerrar el menú lateral (28-dic-2026).
 * Aquí la cuadrícula tiene filas de 1 px y cada tarjeta ocupa tantas filas como mide (más el hueco), con
 * `dense` para que la siguiente llene el hueco más alto. Las tarjetas son hijas directas y no se vuelven a montar
 * cuando cambia el número de columnas; su alto llega con el aviso del ResizeObserver, sin forzar un reacomodo.
 */
export function Columnas({ tarjetas }: { tarjetas: ReactElement[] }) {
  const caja = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    Object.assign(el.style, { gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 20rem), 1fr))', gridAutoRows: '1px', gridAutoFlow: 'row dense' });
    const hueco = parseFloat(getComputedStyle(el).columnGap) || 16;
    const ro = new ResizeObserver((avisos) => {
      for (const a of avisos) {
        const alto = a.borderBoxSize?.[0]?.blockSize ?? a.contentRect.height;
        (a.target as HTMLElement).style.gridRowEnd = `span ${Math.max(1, Math.ceil(alto + hueco))}`;
      }
    });
    const observar = () => [...el.children].forEach((c) => ro.observe(c));
    observar();
    const mo = new MutationObserver(observar);
    mo.observe(el, { childList: true });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, []);

  return <div ref={caja} className="grid items-start gap-x-4">{tarjetas}</div>;
}

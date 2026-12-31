import { useLayoutEffect, useRef, useState } from 'react';

/** Ancho reservado para «Más ▾» (ícono + texto + flecha) y separación entre enlaces (gap-2). */
const MAS = 96, GAP = 8;

/**
 * «Más ▾» del menú propio (map-4, plan §3): cuántas de las `n` entradas caben en la zona. Mide cada entrada una vez con
 * todas a la vista y, al cambiar el ancho, deja las que caben; las demás van a «Más ▾». Sin medir aún, muestra todas;
 * quien la usa se vuelve a montar al cambiar de módulo (key), así mide otra vez con todas a la vista.
 */
export function useDesborde(n: number) {
  const zona = useRef<HTMLDivElement>(null);
  const anchos = useRef<number[]>([]);
  const [caben, setCaben] = useState(n);
  useLayoutEffect(() => {
    const el = zona.current;
    if (!el) return;
    const medir = () => {
      const hijos = [...el.children].filter((h) => (h as HTMLElement).dataset.entrada != null) as HTMLElement[];
      if (anchos.current.length !== n && hijos.length === n && hijos.every((h) => h.offsetWidth > 0)) anchos.current = hijos.map((h) => h.offsetWidth);
      if (anchos.current.length !== n) return;
      const libre = el.clientWidth;
      const total = anchos.current.reduce((a, w) => a + w + GAP, 0) - GAP;
      if (total <= libre) return setCaben(n);
      let usado = MAS, k = 0;
      while (k < n && usado + anchos.current[k]! + GAP <= libre) usado += anchos.current[k++]! + GAP;
      setCaben(k);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n]);
  return { zona, caben };
}

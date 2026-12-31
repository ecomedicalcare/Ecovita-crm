import { useLayoutEffect, useRef, useState } from 'react';

/** Ancho de «Más ▾» mientras no se ha medido (ícono + texto + flecha) y separación entre enlaces (gap-2). */
const MAS = 104, GAP = 8;

/**
 * «Más ▾» del menú propio (map-4, plan §3): cuántas de las `n` entradas caben en la zona. Mide cada entrada una vez con
 * todas a la vista y, al cambiar el ancho, deja las que caben; las demás van a «Más ▾». Sin medir aún, muestra todas;
 * quien la usa se vuelve a montar al cambiar de módulo (key), así mide otra vez con todas a la vista.
 */
export function useDesborde(n: number) {
  const zona = useRef<HTMLDivElement>(null);
  const anchos = useRef<number[]>([]);
  const mas = useRef<HTMLButtonElement>(null), anchoMas = useRef(MAS); // ESP-4: el real, una vez a la vista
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
      if (mas.current?.offsetWidth) anchoMas.current = mas.current.offsetWidth;
      let usado = anchoMas.current, k = 0;
      while (k < n && usado + anchos.current[k]! + GAP <= libre) usado += anchos.current[k++]! + GAP;
      setCaben(k);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    el.addEventListener('desborde', medir);
    return () => { ro.disconnect(); el.removeEventListener('desborde', medir); };
  }, [n]);
  // Al aparecer «Más ▾» se vuelve a calcular con su ancho real
  useLayoutEffect(() => {
    const b = mas.current, el = zona.current;
    if (b && el && b.offsetWidth !== anchoMas.current) el.dispatchEvent(new Event('desborde'));
  });
  return { zona, mas, caben };
}

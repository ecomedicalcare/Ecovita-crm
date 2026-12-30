import { useEffect, useRef, useState } from 'react';

/**
 * true desde que el elemento está a menos de una pantalla de verse (M4 de Inicio, 24-dic-2026): lo pesado de abajo
 * baja recién entonces. Sin IntersectionObserver (equipos viejos), true enseguida; al imprimir, también.
 */
export function useAlVer<T extends Element>(margen = '100% 0px') {
  const ref = useRef<T>(null);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (visto || !el) return;
    if (typeof IntersectionObserver === 'undefined') { setVisto(true); return; }
    const obs = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setVisto(true); obs.disconnect(); } }, { rootMargin: margen });
    obs.observe(el);
    // Al imprimir se ve todo, aunque no se haya bajado hasta ahí
    const imprimir = () => setVisto(true);
    window.addEventListener('beforeprint', imprimir);
    return () => { obs.disconnect(); window.removeEventListener('beforeprint', imprimir); };
  }, [visto, margen]);
  return [ref, visto] as const;
}

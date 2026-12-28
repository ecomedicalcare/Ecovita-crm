import { useEffect, useRef, useState } from 'react';
import { EVENTO_TELON, telonActivo } from '@/lib/telon';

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

/**
 * true cuando el telón ya se abrió y el navegador quedó libre (28-dic-2026): lo de abajo del Dashboard se arma después,
 * para que no le quite cuadros a la animación del telón ni retrase lo de arriba. Sin requestIdleCallback, 200 ms.
 */
export function useTrasTelon() {
  const [listo, setListo] = useState(false);
  useEffect(() => {
    let ocio = 0, reloj = 0, seguro = 0, hecho = false;
    const libre = () => {
      if (hecho) return;
      hecho = true; window.clearTimeout(seguro);
      if (typeof requestIdleCallback === 'function') ocio = requestIdleCallback(() => setListo(true), { timeout: 1500 });
      else reloj = window.setTimeout(() => setListo(true), 200);
    };
    const conTelon = telonActivo();
    // Por si el aviso del telón no llega (se cerró antes de montar esto), a los 3 s igual
    if (conTelon) { window.addEventListener(EVENTO_TELON, libre, { once: true }); seguro = window.setTimeout(libre, 3000); } else libre();
    return () => {
      window.removeEventListener(EVENTO_TELON, libre);
      if (ocio && typeof cancelIdleCallback === 'function') cancelIdleCallback(ocio);
      window.clearTimeout(reloj); window.clearTimeout(seguro);
    };
  }, []);
  return listo;
}

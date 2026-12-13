import { useEffect, useRef, type HTMLAttributes, type RefObject } from 'react';

/**
 * Fila que se desliza de lado (fichas, tarjetas, secciones): el borde se desvanece mientras queda contenido escondido
 * de ese lado, sin flechas, así funciona igual con el dedo, el mouse y el teclado (Carlos, 13-dic-2026: «nada se sale
 * de su caja»). Clases `ck-desliza`, `has-l` y `has-r`; el estilo está en `estilos/07-scroll-hint.css`.
 */
export function useDesvanecer(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.add('ck-desliza');
    let raf = 0;
    const medir = () => {
      raf = 0;
      const max = el.scrollWidth - el.clientWidth;
      const x = Math.abs(el.scrollLeft);
      el.classList.toggle('has-l', max > 4 && x > 4);
      el.classList.toggle('has-r', max > 4 && x < max - 4);
    };
    const pedir = () => {
      if (!raf) raf = requestAnimationFrame(medir);
    };
    el.addEventListener('scroll', pedir, { passive: true });
    const ro = new ResizeObserver(pedir);
    ro.observe(el);
    const mo = new MutationObserver(pedir);
    mo.observe(el, { childList: true, subtree: true });
    pedir();
    return () => {
      el.removeEventListener('scroll', pedir);
      ro.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ref]);
}

/** El contenedor deslizable ya hecho: `<Deslizable como="nav" className="…">`. */
export function Deslizable({ como: Etiqueta = 'div', ...props }: HTMLAttributes<HTMLElement> & { como?: 'div' | 'nav' }) {
  const ref = useRef<HTMLElement>(null);
  useDesvanecer(ref);
  return <Etiqueta ref={ref as RefObject<HTMLDivElement>} {...props} />;
}

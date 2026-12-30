import { useEffect, useRef, type HTMLAttributes, type RefObject } from 'react';

/**
 * Fila que se desliza de lado (fichas, tarjetas, secciones): el borde se desvanece mientras queda contenido escondido
 * de ese lado, sin flechas, así funciona igual con el dedo, el mouse y el teclado (Carlos, 13-dic-2026: «nada se sale
 * de su caja»). Clases `ck-desliza`, `has-l` y `has-r`; el estilo está en `estilos/07-scroll-hint.css`.
 * Con `eje="y"` hace lo mismo arriba y abajo (eco-19, 29-dic-2026: listas y chats que se cortaban en seco contra el pie):
 * utilidad `desliza-y` con `has-t` y `has-b` en `estilos/tokens-kit-piezas.css`.
 */
export function useDesvanecer(ref: RefObject<HTMLElement | null>, eje: 'x' | 'y' = 'x') {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.add(eje === 'y' ? 'desliza-y' : 'ck-desliza');
    let raf = 0;
    const medir = () => {
      raf = 0;
      if (eje === 'y') {
        const max = el.scrollHeight - el.clientHeight;
        el.classList.toggle('has-t', max > 4 && el.scrollTop > 4);
        el.classList.toggle('has-b', max > 4 && el.scrollTop < max - 4);
        return;
      }
      const max = el.scrollWidth - el.clientWidth;
      const x = Math.abs(el.scrollLeft);
      el.classList.toggle('has-l', max > 4 && x > 4);
      el.classList.toggle('has-r', max > 4 && x < max - 4);
    };
    const pedir = () => {
      if (!raf) raf = requestAnimationFrame(medir);
    };
    // Un texto que se escribe letra a letra cambia el contenido en cada cuadro: medirlo tanto obliga a recalcular la página
    // entera y en el celular se traba lo que se anima (eco-20); el borde puede esperar 150 ms
    let espera = 0;
    const cambio = () => {
      if (!espera) espera = window.setTimeout(() => { espera = 0; pedir(); }, 150);
    };
    el.addEventListener('scroll', pedir, { passive: true });
    const ro = new ResizeObserver(pedir);
    ro.observe(el);
    const mo = new MutationObserver(cambio);
    mo.observe(el, { childList: true, subtree: true });
    pedir();
    return () => {
      el.removeEventListener('scroll', pedir);
      ro.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(espera);
    };
  }, [ref, eje]);
}

/** El contenedor deslizable ya hecho: `<Deslizable como="nav" className="…">`. */
export function Deslizable({ como: Etiqueta = 'div', eje = 'x', ...props }: HTMLAttributes<HTMLElement> & { como?: 'div' | 'nav'; eje?: 'x' | 'y' }) {
  const ref = useRef<HTMLElement>(null);
  useDesvanecer(ref, eje);
  return <Etiqueta ref={ref as RefObject<HTMLDivElement>} {...props} />;
}

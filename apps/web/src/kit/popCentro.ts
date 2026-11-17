import { useLayoutEffect, useRef } from 'react';

/**
 * Emergentes que abren HACIA EL CENTRO de la pantalla (regla de Carlos): si el botón está en la mitad izquierda, el
 * panel crece hacia la derecha; si está en la derecha, hacia la izquierda. Nunca se sale de la ventana (margen de 12 px)
 * y, si no cabe debajo, abre arriba. Se usa en el menú del kit y en los emergentes de los módulos.
 */
export function haciaCentro(r: DOMRect, w: number, h: number, sep = 8) {
  const m = 12;
  let x = r.left + r.width / 2 < innerWidth / 2 ? r.left : r.right - w;
  x = Math.min(Math.max(m, x), Math.max(m, innerWidth - w - m));
  let y = r.bottom + sep;
  if (y + h > innerHeight - m && r.top - h - sep >= m) y = r.top - h - sep;
  return { x, y, origen: `${x + w / 2 < r.left + r.width / 2 ? 'right' : 'left'} ${y < r.top ? 'bottom' : 'top'}` };
}

/** Coloca `panel` (position: fixed) junto a `ancla` hacia el centro mientras `abierto`; se recoloca al cambiar el tamaño o hacer scroll.
 *  En celular (≤ 640 px) el CSS del módulo puede volverlo hoja inferior: entonces no se toca. */
export function usePopCentro<A extends HTMLElement, P extends HTMLElement>(abierto: boolean, hoja = 640) {
  const ancla = useRef<A>(null);
  const panel = useRef<P>(null);
  useLayoutEffect(() => {
    if (!abierto) return;
    const colocar = () => {
      const a = ancla.current, p = panel.current;
      if (!a || !p) return;
      if (innerWidth <= hoja) { p.style.removeProperty('left'); p.style.removeProperty('top'); p.classList.add('is-hoja'); return; }
      p.classList.remove('is-hoja');
      const { x, y, origen } = haciaCentro(a.getBoundingClientRect(), p.offsetWidth, p.offsetHeight);
      p.style.left = `${x}px`; p.style.top = `${y}px`; p.style.transformOrigin = origen;
    };
    colocar();
    const ro = new ResizeObserver(colocar);
    if (panel.current) ro.observe(panel.current);
    addEventListener('resize', colocar); addEventListener('scroll', colocar, true);
    return () => { ro.disconnect(); removeEventListener('resize', colocar); removeEventListener('scroll', colocar, true); };
  }, [abierto, hoja]);
  return { ancla, panel };
}

import { useCallback, useEffect, useRef, type RefObject } from 'react';

/**
 * Dos marcas que se deslizan dentro del menú:
 *   · Indicador del ítem activo (.crm-nav-indicator) = sidebar.js › updateNavIndicator: sigue al ítem activo
 *     (el del submenú abierto o el de primer nivel; nunca las copias de Favoritos).
 *   · Píldora que sigue al mouse (.crm-nav-hover) = crm-nav.js › pildora: al pasar el mouse o con el foco del teclado.
 * Además, al cargar lleva el ítem activo a la vista si quedó abajo (setupActiveIndicator).
 */
const SEL_ITEM = '.crm-nav-item, .crm-submenu-item';

export function usePildoraIndicador(nav: RefObject<HTMLElement | null>, deps: unknown[]) {
  const indicador = useRef<HTMLSpanElement>(null);
  const pildora = useRef<HTMLSpanElement>(null);

  const actualizar = useCallback(() => {
    const n = nav.current;
    const ind = indicador.current;
    if (!n || !ind) return;
    const act =
      n.querySelector<HTMLElement>('.crm-nav-group:not(.crm-favs__list) .crm-submenu.open .crm-submenu-item.active') ??
      n.querySelector<HTMLElement>('.crm-nav-group:not(.crm-favs__list) > .crm-nav-item.active');
    if (!act || !act.offsetParent) {
      ind.style.opacity = '0';
      return;
    }
    const nr = n.getBoundingClientRect();
    const r = act.getBoundingClientRect();
    ind.style.top = `${r.top - nr.top + n.scrollTop}px`;
    ind.style.height = `${r.height}px`;
    ind.style.opacity = '1';
  }, [nav]);

  // Después de cada cambio (página, grupos, submenús, favoritos, ancho del menú) y al terminar las transiciones
  useEffect(() => {
    actualizar();
    const t1 = window.setTimeout(actualizar, 380);
    const t2 = window.setTimeout(actualizar, 420);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    const n = nav.current;
    if (!n) return;
    let t = 0;
    const alRedimensionar = () => {
      window.clearTimeout(t);
      t = window.setTimeout(actualizar, 150);
    };
    window.addEventListener('resize', alRedimensionar);
    const sb = n.closest('.crm-sidebar');
    const alTransicion = (e: Event) => e.target === sb && actualizar();
    sb?.addEventListener('transitionend', alTransicion);

    const act = n.querySelector<HTMLElement>('.crm-nav-group:not(.crm-favs__list) .active');
    if (act && n.scrollHeight > n.clientHeight) {
      const r = act.getBoundingClientRect();
      const nr = n.getBoundingClientRect();
      if (r.bottom > nr.bottom - 20) n.scrollTop += r.bottom - nr.bottom + nr.height / 3;
    }

    const p = pildora.current;
    const mover = (el: HTMLElement | null) => {
      if (!p || !el || !el.offsetParent) return;
      const nr = n.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      Object.assign(p.style, { top: `${r.top - nr.top + n.scrollTop}px`, left: `${r.left - nr.left}px`, width: `${r.width}px`, height: `${r.height}px`, opacity: '1' });
    };
    const over = (e: MouseEvent) => {
      const el = (e.target as Element).closest<HTMLElement>(SEL_ITEM);
      if (el && n.contains(el)) mover(el);
    };
    const foco = (e: FocusEvent) => {
      const el = (e.target as Element).closest<HTMLElement>(SEL_ITEM);
      if (el?.matches(':focus-visible')) mover(el);
    };
    const apagar = () => p && (p.style.opacity = '0');
    n.addEventListener('mouseover', over);
    n.addEventListener('focusin', foco);
    n.addEventListener('mouseleave', apagar);
    n.addEventListener('scroll', apagar, { passive: true });
    return () => {
      window.removeEventListener('resize', alRedimensionar);
      window.clearTimeout(t);
      sb?.removeEventListener('transitionend', alTransicion);
      n.removeEventListener('mouseover', over);
      n.removeEventListener('focusin', foco);
      n.removeEventListener('mouseleave', apagar);
      n.removeEventListener('scroll', apagar);
    };
  }, [nav, actualizar]);

  return { indicador, pildora, actualizar };
}

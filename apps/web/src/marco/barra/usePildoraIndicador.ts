import { useCallback, useEffect, useRef, type RefObject } from 'react';

/**
 * Dos marcas que se deslizan dentro del menú:
 *   · Liquid rail del ítem activo (.crm-nav-indicator): sigue al ítem activo (el del submenú abierto o el de primer
 *     nivel; nunca las copias de Favoritos) con dos gotas bajo un filtro líquido.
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
      // Oculta y sin alto: una capa absoluta más alta que la lista estira el área de scroll del menú
      Object.assign(ind.style, { visibility: 'hidden', height: '0px' });
      delete n.dataset.rail;
      return;
    }
    // Liquid rail (ui-6b, Carlos 12-dic-2026): la capa cubre la lista y lleva el filtro líquido; la punta llega primero
    // y la cola la alcanza, así la píldora se estira hacia el módulo nuevo. El ítem activo deja de pintar su fondo.
    ind.style.height = '0px';
    ind.style.height = `${n.scrollHeight}px`;
    const nr = n.getBoundingClientRect();
    const r = act.getBoundingClientRect();
    const caja = { top: r.top - nr.top + n.scrollTop, left: r.left - nr.left, width: r.width, height: r.height };
    for (const gota of ind.querySelectorAll<HTMLElement>('i')) {
      const cola = gota.dataset.gota === 'cola';
      const nueva = !n.dataset.rail;
      if (nueva) gota.style.transition = 'none';
      Object.assign(gota.style, {
        top: `${caja.top}px`, height: `${caja.height}px`,
        left: `${caja.left + (cola ? 6 : 0)}px`, width: `${Math.max(0, caja.width - (cola ? 12 : 0))}px`,
      });
      if (nueva) { void gota.offsetWidth; gota.style.transition = ''; }
    }
    ind.style.visibility = 'visible';
    n.dataset.rail = 'on';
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
    // Al abrir o colapsar el menú cambia el alto de la lista: la píldora del mouse vuelve arriba (si se queda donde
    // estaba con el menú colapsado, estira el scroll y el menú se ve corrido hasta pasar el mouse) y el scroll se
    // ajusta al nuevo alto.
    const reubicar = () => {
      const p = pildora.current;
      if (p) Object.assign(p.style, { opacity: '0', top: '0px', height: '0px' });
      actualizar();
      const max = Math.max(0, n.scrollHeight - n.clientHeight);
      if (n.scrollTop > max) n.scrollTop = max;
    };
    const alTransicion = (e: Event) => e.target === sb && reubicar();
    // Solo cuando cambia de colapsado a abierto (o al revés), no con cualquier clase del menú
    let colapsado = sb?.classList.contains('collapsed');
    const obs = sb ? new MutationObserver(() => {
      const c = sb.classList.contains('collapsed');
      if (c !== colapsado) { colapsado = c; requestAnimationFrame(reubicar); }
    }) : null;
    if (sb) obs!.observe(sb, { attributes: true, attributeFilter: ['class'] });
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
    const apagar = () => p && Object.assign(p.style, { opacity: '0', top: '0px', height: '0px' });
    n.addEventListener('mouseover', over);
    n.addEventListener('focusin', foco);
    n.addEventListener('mouseleave', apagar);
    n.addEventListener('scroll', apagar, { passive: true });
    return () => {
      window.removeEventListener('resize', alRedimensionar);
      window.clearTimeout(t);
      sb?.removeEventListener('transitionend', alTransicion);
      obs?.disconnect();
      n.removeEventListener('mouseover', over);
      n.removeEventListener('focusin', foco);
      n.removeEventListener('mouseleave', apagar);
      n.removeEventListener('scroll', apagar);
    };
  }, [nav, actualizar]);

  return { indicador, pildora, actualizar };
}

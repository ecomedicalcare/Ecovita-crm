import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { saltarRail } from './railGoo';

/**
 * Dos marcas que se deslizan dentro del menú:
 *   · Liquid rail del ítem activo (.crm-nav-indicator): sigue al ítem activo (el del submenú abierto o el de primer
 *     nivel; nunca las copias de Favoritos) y salta como PestanasGoo (railGoo.ts) bajo un filtro líquido.
 *   · Píldora que sigue al mouse (.crm-nav-hover) = crm-nav.js › pildora: al pasar el mouse o con el foco del teclado.
 * Además, al cargar lleva el ítem activo a la vista si quedó abajo (setupActiveIndicator).
 */
const SEL_ITEM = '.crm-nav-item, .crm-submenu-item';

export function usePildoraIndicador(nav: RefObject<HTMLElement | null>, deps: unknown[]) {
  const indicador = useRef<HTMLSpanElement>(null);
  const pildora = useRef<HTMLSpanElement>(null);
  const ultimo = useRef<HTMLElement | null>(null);
  const destino = useRef<number[]>([]);
  const espera = useRef(0);

  const actualizar = useCallback(() => {
    const n = nav.current;
    const ind = indicador.current;
    if (!n || !ind) return;
    // Con el menú colapsado los submenús no se ven (van en el flotante): la marca va en el módulo, nunca en un submódulo
    // escondido, que dejaba una mancha junto al menú (Carlos, 13-dic-2026)
    const sub = n.querySelector<HTMLElement>('.crm-nav-group:not(.crm-favs__list) .crm-submenu.open .crm-submenu-item.active');
    const act = (sub?.offsetParent ? sub : null) ?? n.querySelector<HTMLElement>('.crm-nav-group:not(.crm-favs__list) > .crm-nav-item.active');
    // Oculta y sin alto: una capa absoluta más alta que la lista estira el área de scroll del menú
    const ocultar = () => {
      Object.assign(ind.style, { visibility: 'hidden', top: '0px', height: '0px' });
      delete n.dataset.rail;
    };
    if (!act || !act.offsetParent) {
      // Al cambiar de módulo el nuevo activo puede tardar un instante (su grupo o submenú se abre): el rail espera en su
      // sitio y vuelve a mirar, en vez de esconderse y entrar desde arriba
      if (n.dataset.rail && !espera.current) {
        espera.current = window.setTimeout(() => { espera.current = 0; ocultar(); }, 450);
        return;
      }
      if (!espera.current) ocultar();
      return;
    }
    // Liquid rail (ui-6b; ui-marco-1 S4): la capa del filtro cubre solo el tramo entre el ítem de antes y el nuevo (no toda
    // la lista, que estiraría el scroll) y la pastilla salta como PestanasGoo (railGoo.ts).
    window.clearTimeout(espera.current);
    espera.current = 0;
    const nr = n.getBoundingClientRect();
    const r = act.getBoundingClientRect();
    const caja = { top: r.top - nr.top + n.scrollTop, left: r.left - nr.left, width: r.width, height: r.height };
    const cuerpo = ind.querySelector<HTMLElement>('[data-gota="cuerpo"]');
    const saltos = [...ind.querySelectorAll<HTMLElement>('[data-gota="salto"]')];
    if (!cuerpo) return;
    // Mismo ítem en el mismo sitio (el ResizeObserver avisa al empezar a observar y los repasos de 380/420 ms): no se toca,
    // o se cortaba el salto a medio camino (Carlos, 13-dic-2026); con 2 px de margen, porque el ítem se corre décimas.
    const meta = [caja.top, caja.left, caja.width, caja.height];
    if (n.dataset.rail && ultimo.current === act && meta.every((v, i) => Math.abs(v - (destino.current[i] ?? -1e9)) < 2)) return;
    const antes = destino.current;
    destino.current = meta;
    // Solo salta al cambiar de módulo; si el mismo ítem se movió (submenú, favoritos), el rail lo acompaña sin efecto
    const salta = !!n.dataset.rail && ultimo.current !== act && antes.length === 4;
    ultimo.current = act;
    const desde = salta ? antes[0]! : caja.top;
    const borde = 16;
    const arriba = Math.max(0, Math.min(caja.top, desde) - borde);
    const abajo = Math.max(caja.top, desde) + caja.height + borde;
    Object.assign(ind.style, { top: `${arriba}px`, height: `${abajo - arriba}px` });
    const b = { top: caja.top - arriba, left: caja.left, width: caja.width, height: caja.height };
    Object.assign(cuerpo.style, { translate: `${b.left}px ${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    if (salta) saltarRail(cuerpo, saltos, { top: desde - arriba, left: antes[1]!, width: antes[2]!, height: antes[3]! }, b);
    ind.style.visibility = 'visible';
    n.dataset.rail = 'on';
  }, [nav]);

  // Después de cada cambio (página, grupos, submenús, favoritos, ancho del menú) y al terminar las transiciones
  useEffect(() => {
    actualizar();
    const t1 = window.setTimeout(actualizar, 380);
    const t2 = window.setTimeout(actualizar, 420);
    // Mientras un submenú se abre o se cierra, el ítem activo se corre cuadro a cuadro: el rail lo acompaña
    const ro = new ResizeObserver(() => actualizar());
    nav.current?.querySelectorAll('.crm-nav-group, .crm-submenu').forEach((e) => ro.observe(e));
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro.disconnect();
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

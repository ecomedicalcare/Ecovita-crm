import type { NavigateFunction } from 'react-router-dom';
import { enlaceQueNavega } from './progreso';

/**
 * Navegación SPA con View Transitions (pedido de Carlos, 19-nov-2026): al tocar un enlace interno, el cambio de pantalla
 * pasa por document.startViewTransition() y la página se funde en ~180 ms (el menú y el header no se mueven: tienen su
 * propio view-transition-name). Sin soporte en el navegador, o con «Movimiento» apagado en Personalizar o el sistema en
 * movimiento reducido, se navega igual que siempre (la aparición de Aparicion.tsx hace el fundido).
 *
 * No es otro sistema de rutas: sigue mandando React Router (permisos, RequireAuth, rutas protegidas). Solo se marca el
 * clic con preventDefault (así <Link> no navega por su cuenta, pero sus onClick propios sí corren) y se navega con el
 * mismo navigate() de React Router, dentro de la transición. React Router actualiza la ruta con startTransition (así una
 * pantalla que aún carga no muestra el esqueleto): la transición espera a que la ruta nueva ya esté pintada (tope
 * 500 ms). También guarda y devuelve la posición del scroll de cada pantalla, para que volver a un módulo lo deje donde
 * estaba.
 */
type ConVt = Document & { startViewTransition?: (fn: () => void | Promise<void>) => { finished: Promise<void> } };
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
/** La altura se guarda por pantalla (ruta), no por filtros: los filtros, pestañas y vistas viven en la URL y no son otra pantalla. */
const clave = () => location.pathname;

/* ── la ruta nueva ya se pintó (lo avisa el marco en un useLayoutEffect) ── */
let alPintar: (() => void) | null = null;
export const avisarRuta = () => { const f = alPintar; alPintar = null; f?.(); };
const esperarRuta = () => new Promise<void>((ok) => { alPintar = ok; window.setTimeout(() => { if (alPintar === ok) { alPintar = null; ok(); } }, 500); });

/* ── posición del scroll por pantalla (solo en esta pestaña) ── */
const posiciones = new Map<string, number>();
export const guardarScroll = () => posiciones.set(clave(), window.scrollY);
/** Al llegar a una pantalla: si ya se visitó vuelve a su altura; si es nueva, arriba. */
export function ponerScroll(alAbrir = false) {
  // Al abrir la app sin posición guardada ya se está arriba: mover el scroll forzaba un recálculo antes de pintar
  if (alAbrir && !posiciones.has(clave())) return;
  const y = posiciones.get(clave()) ?? 0;
  window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
}

export function escucharTransiciones(navegar: NavigateFunction) {
  const alClic = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]') ?? null;
    if (e.defaultPrevented || !enlaceQueNavega(a, e) || a!.hasAttribute('data-sin-transicion')) return;
    const u = new URL(a!.href, location.href), destino = u.pathname + u.search + u.hash;
    e.preventDefault(); // <Link> ve el clic marcado y no navega solo; sus onClick (cerrar el menú, etc.) sí corren
    const d = document as ConVt;
    // El clic sigue su camino (los onClick del enlace corren primero; una microtarea correría antes que ellos) y luego se navega
    window.setTimeout(() => {
      if (location.pathname + location.search + location.hash === destino) return; // el onClick del enlace ya navegó por su cuenta
      if (!d.startViewTransition || quieto()) { navegar(destino); return; }
      const html = document.documentElement;
      html.classList.add('eco-vt');
      const vt = d.startViewTransition(() => { const p = esperarRuta(); navegar(destino); return p; });
      void vt.finished.finally(() => html.classList.remove('eco-vt'));
    }, 0);
  };
  // La altura de cada pantalla se anota al desplazarse (en «atrás» la ruta ya cambió cuando llega el aviso)
  let pend = false;
  const alScroll = () => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; guardarScroll(); }); };
  document.addEventListener('click', alClic, true);
  window.addEventListener('scroll', alScroll, { passive: true });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  return () => { document.removeEventListener('click', alClic, true); window.removeEventListener('scroll', alScroll); };
}

/**
 * Al cambiar un filtro, una pestaña o una vista de la misma pantalla, la lista puede quedar más corta y el navegador subiría
 * la página (pedido de Carlos, 21-nov-2026). Se conserva la altura que tenía (el espacio de abajo queda en blanco) hasta que
 * la persona sube lo suficiente o cambia de pantalla; así el botón que tocó se queda donde estaba.
 */
let soltarAltura: (() => void) | null = null;
export function sostenerAltura() {
  const cuerpo = document.body, pantalla = document.querySelector<HTMLElement>('main > *');
  if (!pantalla || window.scrollY < 1) return;
  soltarAltura?.();
  cuerpo.style.minHeight = `${document.documentElement.scrollHeight}px`;
  // alto real: el final de la pantalla (no se estira)
  const real = () => pantalla.getBoundingClientRect().bottom + window.scrollY + 48;
  const revisar = () => { if (window.scrollY + window.innerHeight <= real()) soltarAltura?.(); };
  window.addEventListener('scroll', revisar, { passive: true });
  soltarAltura = () => { cuerpo.style.minHeight = ''; window.removeEventListener('scroll', revisar); soltarAltura = null; };
}
export const soltarAlturaSostenida = () => soltarAltura?.();

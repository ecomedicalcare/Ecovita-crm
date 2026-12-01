/**
 * Barra de progreso al navegar = crm-nav.js (sección 3): una barra en el borde inferior del header (arriba del todo si
 * no hay header) y el ítem del menú que se tocó se llena de verde a azul. En el CRM termina cuando carga la página
 * nueva; aquí, cuando la pantalla nueva terminó de descargarse y dibujarse (<FinDeNavegacion /> en el marco).
 */
let barra: HTMLDivElement | null = null;
let relleno: HTMLElement | null = null;
let tick = 0;
let seguro = 0;
let valor = 0;
let itemNav: HTMLElement | null = null;

function crearBarra() {
  if (barra?.isConnected) return barra;
  barra = document.createElement('div');
  // Estilos con Tailwind (plan CSS propio, fase B4); `crm-navbar` queda como gancho de las variables del vidrio
  barra.className =
    'crm-navbar pointer-events-none absolute inset-x-0 -bottom-px z-5 h-0.75 overflow-hidden rounded-xs opacity-0 transition-opacity duration-300 [&.is-on]:opacity-100 [&.is-top]:fixed [&.is-top]:top-0 [&.is-top]:bottom-auto [&.is-top]:z-3000 [&.is-top]:rounded-none print:hidden';
  barra.setAttribute('aria-hidden', 'true');
  relleno = document.createElement('i');
  relleno.className = 'block h-full w-0 rounded-xs bg-linear-to-r from-progreso-1 to-progreso-2 shadow-progreso transition-[width] duration-200';
  barra.appendChild(relleno);
  const hdr = document.querySelector('.crm-content-header');
  if (hdr) hdr.appendChild(barra);
  else {
    barra.classList.add('is-top');
    document.body.appendChild(barra);
  }
  return barra;
}

function pintar(v: number) {
  if (relleno) relleno.style.width = `${v}%`;
  itemNav?.style.setProperty('--sg-p', `${v}%`);
}

export function iniciarProgreso(item: HTMLElement | null) {
  crearBarra();
  window.clearInterval(tick);
  window.clearTimeout(seguro);
  if (itemNav && itemNav !== item) itemNav.classList.remove('is-navegando');
  itemNav = item;
  itemNav?.classList.add('is-navegando');
  valor = 8;
  if (relleno) {
    relleno.style.transition = 'none';
    relleno.style.width = '0';
    void relleno.offsetWidth;
    relleno.style.transition = '';
  }
  barra?.classList.add('is-on');
  pintar(valor);
  tick = window.setInterval(() => {
    valor += (90 - valor) * 0.1;
    pintar(valor);
  }, 140);
  // Si no hubo cambio de pantalla, la barra se va sola
  seguro = window.setTimeout(terminarProgreso, 12000);
}

export function terminarProgreso() {
  window.clearInterval(tick);
  window.clearTimeout(seguro);
  if (!barra || !barra.classList.contains('is-on')) return;
  pintar(100);
  const it = itemNav;
  itemNav = null;
  window.setTimeout(() => {
    barra?.classList.remove('is-on');
    it?.classList.remove('is-navegando');
    window.setTimeout(() => {
      if (relleno) relleno.style.width = '0';
      it?.style.removeProperty('--sg-p');
    }, 300);
  }, 220);
}

/** ¿Este clic navega a otra pantalla de la app? (enlaceQueNavega de crm-nav.js) */
export function enlaceQueNavega(a: HTMLAnchorElement | null, e: MouseEvent) {
  // A diferencia del CRM no se mira e.defaultPrevented: los <Link> de React Router siempre lo marcan al navegar.
  if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  if (a.target && a.target !== '_self') return false;
  if (a.hasAttribute('download') || a.hasAttribute('data-no-progreso')) return false;
  const raw = a.getAttribute('href') ?? '';
  if (!raw || raw.startsWith('#') || /^(javascript|mailto|tel|sms|whatsapp):/i.test(raw)) return false;
  let u: URL;
  try {
    u = new URL(a.href, location.href);
  } catch {
    return false;
  }
  if (u.origin !== location.origin) return false;
  if (u.pathname === location.pathname && u.search === location.search) return false; // misma pantalla
  if (/(pdf|export|descargar|download|zip|xlsx|csv)/i.test(u.pathname + u.search)) return false;
  return true;
}

/**
 * Escucha los clics de toda la página (una vez, desde el marco). Devuelve la función para dejar de escuchar.
 * Se decide en la fase de captura, ANTES de que React Router cambie la ruta (en el CRM la página nueva tarda en llegar;
 * aquí el cambio es inmediato y, si se mirara después, la ruta ya sería la nueva).
 */
export function escucharNavegacion() {
  const alClic = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]') ?? null;
    if ((e.target as Element | null)?.closest?.('.crm-fav-btn') || !enlaceQueNavega(a, e)) return; // la estrella no navega
    iniciarProgreso(a?.closest('.crm-sidebar') ? a : null);
  };
  document.addEventListener('click', alClic, true);
  return () => document.removeEventListener('click', alClic, true);
}

import { aplicarTema, temaActual } from './tema';

/**
 * Cambio de tema «gota de agua» (pedido de Carlos): al tocar el botón, el nuevo tema nace desde el botón como una
 * gota que cae al agua y se expande a todo el CRM, con dos ondas que se abren detrás. Usa View Transitions (el CRM
 * de verdad, no un color plano); donde no existe, o con «reducir movimiento», solo salen las ondas y el cambio es directo.
 */
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
type ConTransicion = Document & { startViewTransition?: (fn: () => void) => { ready: Promise<void>; finished: Promise<void> } };

function ondas(x: number, y: number, oscuro: boolean, nombre: boolean) {
  const g = document.createElement('div');
  g.className = `eco-gota${oscuro ? ' is-oscuro' : ''}`;
  g.setAttribute('aria-hidden', 'true');
  g.style.setProperty('--x', `${x}px`); g.style.setProperty('--y', `${y}px`);
  if (nombre) g.style.setProperty('view-transition-name', 'eco-gota');
  g.innerHTML = '<i></i><i></i><i></i>';
  document.body.appendChild(g);
  window.setTimeout(() => g.remove(), 1100);
}

export function alternarTemaGota(origen?: Element | null) {
  const nuevo = temaActual() === 'dark' ? 'light' : 'dark';
  const btn = origen ?? document.querySelector('.theme-toggle');
  const r = btn?.getBoundingClientRect();
  const x = r ? r.left + r.width / 2 : innerWidth - 60, y = r ? r.top + r.height / 2 : 40;
  const d = document as ConTransicion;
  if (quieto() || !d.startViewTransition) { if (!quieto()) ondas(x, y, nuevo === 'dark', false); aplicarTema(nuevo, true); return; }
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.documentElement.classList.add('eco-tema-gota');
  const vt = d.startViewTransition(() => { aplicarTema(nuevo, true); ondas(x, y, nuevo === 'dark', true); });
  void vt.ready.then(() => {
    document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R * 0.35}px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`], offset: [0, 0.35, 1] } as PropertyIndexedKeyframes,
      { duration: 640, easing: 'cubic-bezier(.22, .8, .25, 1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => undefined);
  void vt.finished.finally(() => document.documentElement.classList.remove('eco-tema-gota'));
}

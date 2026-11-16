/**
 * Inclinación 3D de una tarjeta al pasar el puntero (como las tarjetas «Mes» del CRM, agenda-mes3d.js): el puntero
 * fija --rx / --ry y un brillo (--gx / --gy) que la recorre. Solo con mouse y sin «movimiento reducido».
 */
const FINO = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
const QUIETO = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const inclinar = FINO && !QUIETO ? {
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--ry', `${((x - 0.5) * 8).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - y) * 8).toFixed(2)}deg`);
    el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
  },
  onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { for (const k of ['--rx', '--ry', '--gx', '--gy']) e.currentTarget.style.removeProperty(k); },
} : {};

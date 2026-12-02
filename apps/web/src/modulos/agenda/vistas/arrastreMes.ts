import { useEffect, useRef } from 'react';
import type { CitaAgenda } from '@ecovita/shared';
import { diaCorto, h12 } from '../util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Arrastre en la vista Mes (agenda-arrastre.js · modo «mes»): la cita se levanta inclinada y sigue al puntero, el día bajo
 * el puntero se marca, un globo dice a qué día va (con la misma hora) y, al soltar, cae en su día con rebote y destello.
 * Sobre el zafacón, va a la papelera. Esc cancela; en táctil, mantener presionado y arrastrar.
 */
interface Opc { mover?: (c: CitaAgenda, fecha: string, hora: string, medico: number | null) => Promise<boolean> | void; papelera?: (c: CitaAgenda) => void }
interface G { c: CitaAgenda; el: HTMLElement; x0: number; y0: number; ox: number; oy: number; activo: boolean; timer: number; clon: HTMLElement | null; globo: HTMLElement | null; dest: string | null; zafa: boolean; lx: number; rot: number }
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useArrastreMes(o: Opc) {
  const g = useRef<G | null>(null), opc = useRef(o), ultimo = useRef(0);
  opc.current = o;
  const marca = (dest: string | null) => document.querySelectorAll<HTMLElement>('.ag-mes__dia').forEach((d) => d.classList.toggle('is-destino', d.dataset.dia === dest));
  const limpiar = () => {
    const s = g.current; g.current = null;
    if (!s) return;
    window.clearTimeout(s.timer); s.globo?.remove(); marca(null);
    s.el.classList.remove('ag-arr-hueco');
    document.querySelector('.ag-zafa')?.classList.remove('is-blanco');
    document.documentElement.classList.remove('arrastre-html', 'ag-arr-agarra', 'ag-arr-zafa');
  };
  const activar = (s: G) => {
    s.activo = true; ultimo.current = Date.now();
    const r = s.el.getBoundingClientRect(), k = s.el.cloneNode(true) as HTMLElement;
    k.classList.add('ag-arr-clon', 'arr-clon'); Object.assign(k.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${Math.max(150, r.width)}px`, height: `${r.height}px` });
    document.body.appendChild(k); requestAnimationFrame(() => k.classList.add('is-alzada'));
    s.clon = k; s.el.classList.add('ag-arr-hueco');
    s.globo = document.createElement('div'); s.globo.className = 'arr-globo'; s.globo.hidden = true; document.body.appendChild(s.globo);
    document.documentElement.classList.add('arrastre-html', 'ag-arr-agarra');
    if (opc.current.papelera) document.documentElement.classList.add('ag-arr-zafa');
    navigator.vibrate?.(10);
  };
  const mover = (x: number, y: number) => {
    const s = g.current; if (!s) return;
    if (!s.activo) { const d = Math.hypot(x - s.x0, y - s.y0); if (s.timer) { if (d > 10) limpiar(); return; } if (d < 5) return; activar(s); }
    s.rot = quieto() ? 0 : Math.max(-7, Math.min(7, s.rot * 0.7 + (x - s.lx) * 0.5)); s.lx = x;
    Object.assign(s.clon!.style, { left: `${x - s.ox}px`, top: `${y - s.oy}px`, rotate: `${s.rot}deg` });
    const z = opc.current.papelera ? document.querySelector<HTMLElement>('.ag-zafa')?.getBoundingClientRect() : null;
    s.zafa = !!z && x >= z.left - 12 && x <= z.right + 12 && y >= z.top - 12 && y <= z.bottom + 12;
    document.querySelector('.ag-zafa')?.classList.toggle('is-blanco', s.zafa);
    s.clon!.style.pointerEvents = 'none';
    const cel = s.zafa ? null : document.elementFromPoint(x, y)?.closest<HTMLElement>('.ag-mes__dia[data-dia]');
    s.dest = cel?.dataset.dia ?? null; marca(s.dest);
    const gl = s.globo!; gl.hidden = !s.dest && !s.zafa;
    gl.classList.toggle('is-bloq', s.zafa);
    gl.textContent = s.zafa ? 'Suelta para enviarla a la papelera' : s.dest ? `${diaCorto(s.dest)}${s.c.hora ? ` · ${h12(s.c.hora)}` : ''}` : '';
    Object.assign(gl.style, { left: `${x}px`, top: `${y - s.oy - 8}px` });
  };
  const soltar = async (cancelar: boolean) => {
    const s = g.current; if (!s) return;
    const { c, clon, dest, zafa, activo } = s;
    if (activo) ultimo.current = Date.now(); // el clic al soltar no abre la cita
    limpiar();
    if (!activo || !clon) return;
    if (!cancelar && zafa) { const fin = () => { clon.remove(); opc.current.papelera?.(c); }; if (quieto()) return fin();
      const z = document.querySelector<HTMLElement>('.ag-zafa')!.getBoundingClientRect(), r = clon.getBoundingClientRect();
      return void clon.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${z.left + z.width / 2 - r.left - r.width / 2}px, ${z.top + z.height / 2 - r.top - r.height / 2}px) scale(.12)`, opacity: 0.2 }], { duration: 380, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).finished.then(fin, fin); }
    const cambia = !cancelar && dest && dest !== c.fecha.slice(0, 10);
    const r = (cambia ? document.querySelector<HTMLElement>(`.ag-mes__dia[data-dia="${dest}"]`) : s.el)?.getBoundingClientRect();
    clon.classList.add('is-aterriza');
    if (r) Object.assign(clon.style, { left: `${r.left + 6}px`, top: `${r.top + 30}px`, rotate: '0deg', opacity: '0' });
    window.setTimeout(() => clon.remove(), quieto() ? 0 : 320);
    if (!cambia) return;
    await opc.current.mover?.(c, dest, c.hora ?? '08:00', null);
    if (!quieto()) requestAnimationFrame(() => document.querySelector<HTMLElement>(`.ag-chip[data-cita="${c.id}"]`)?.animate(
      [{ transform: 'scale(1.08)' }, { transform: 'scale(.96)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.34, 1.56, .64, 1)' }));
  };
  useEffect(() => {
    const mv = (e: PointerEvent) => { if (g.current) mover(e.clientX, e.clientY); };
    const up = () => { if (g.current) void soltar(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && g.current?.activo) { e.stopPropagation(); void soltar(true); } };
    const tm = (e: TouchEvent) => { if (g.current?.activo) e.preventDefault(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('keydown', esc, true);
    document.addEventListener('touchmove', tm, { passive: false });
    return () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', esc, true); document.removeEventListener('touchmove', tm); };
  });
  const empezar = (e: React.PointerEvent<HTMLElement>, c: CitaAgenda) => {
    if (e.button !== 0 || g.current || !opc.current.mover) return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    g.current = { c, el, x0: e.clientX, y0: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, activo: false, timer: 0, clon: null, globo: null, dest: null, zafa: false, lx: e.clientX, rot: 0 };
    if (e.pointerType === 'touch') g.current.timer = window.setTimeout(() => { if (g.current && !g.current.activo) { g.current.timer = 0; activar(g.current); } }, 380);
  };
  return { empezar, recienArrastro: () => Date.now() - ultimo.current < 400 };
}

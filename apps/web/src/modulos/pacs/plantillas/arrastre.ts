import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { sinMovimiento } from '@/kit';

/**
 * Arrastrar para ordenar (Arrastre de pacs-plantillas.js, el mismo efecto de la Agenda): la tarjeta se levanta como un
 * clon que se inclina según la velocidad, deja un hueco punteado, las demás se corren con resorte (FLIP) y al soltar el
 * clon cae en su sitio con un destello. Ratón: basta moverla 6 px. Táctil: mantener presionada 0,35 s. Alt + flechas
 * con el teclado. El orden vive en el estado (React mueve los nodos); el clon va en <body>.
 */
export function clonar(el: HTMLElement, clase: string) {
  const r = el.getBoundingClientRect(), c = el.cloneNode(true) as HTMLElement;
  c.removeAttribute('data-id'); c.classList.add('arrastre-clon', ...clase.split(' ').filter(Boolean)); c.setAttribute('aria-hidden', 'true');
  Object.assign(c.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.appendChild(c);
  requestAnimationFrame(() => c.classList.add('is-alzada'));
  return c;
}
export function destello(el: Element) {
  if (sinMovimiento() || !el.isConnected) return;
  const r = el.getBoundingClientRect(), d = document.createElement('div');
  d.className = 'arrastre-destello';
  Object.assign(d.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.appendChild(d);
  d.animate([{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.06)' }], { duration: 650, easing: 'ease-out' }).finished.then(() => d.remove(), () => d.remove());
}
/** El clon cae sobre el elemento real con resorte, se endereza y deja el destello. */
export function aterrizar(clon: HTMLElement, el: Element | null) {
  return new Promise<void>((res) => {
    const fin = () => { clon.remove(); if (el) destello(el); res(); };
    if (!el || sinMovimiento() || typeof clon.animate !== 'function') { fin(); return; }
    const a = clon.getBoundingClientRect(), b = el.getBoundingClientRect();
    Object.assign(clon.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    clon.classList.add('is-aterriza');
    clon.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.34, 1.4, .64, 1)' }).finished.then(fin, fin);
  });
}
export const inclinar = (vx: number) => `${Math.max(-6, Math.min(6, vx * 7)).toFixed(2)}deg`;
export const sinTocarPagina = (e: TouchEvent) => e.preventDefault();

interface G { id: number; el: HTMLElement; x0: number; y0: number; x: number; y: number; vivo: boolean; tactil: boolean; vx: number; lx: number; lt: number;
  offX: number; offY: number; clon?: HTMLElement; antes: number[]; ultimo: number | null; t?: number; raf?: number }

export function useArrastre(ids: number[], guardar: (nuevo: number[], antes: number[]) => void, activo: boolean) {
  const [orden, setOrden] = useState(ids), ref = useRef<HTMLDivElement>(null), g = useRef<G | null>(null), ord = useRef(ids);
  const rects = useRef<Map<number, DOMRect> | null>(null), sinClic = useRef(false), [agarre, setAgarre] = useState<number | null>(null);
  ord.current = orden;
  const clave = ids.join();
  useEffect(() => { if (!g.current) setOrden(ids); }, [clave]); // eslint-disable-line react-hooks/exhaustive-deps
  const tarjetas = () => [...(ref.current?.querySelectorAll<HTMLElement>(':scope > [data-id]') ?? [])];
  const medir = () => new Map(tarjetas().map((c) => [Number(c.dataset.id), c.getBoundingClientRect()]));
  useLayoutEffect(() => {
    const antes = rects.current; rects.current = null;
    if (!antes || sinMovimiento()) return;
    for (const c of tarjetas()) {
      const a = antes.get(Number(c.dataset.id)), b = c.getBoundingClientRect();
      if (!a || (Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1)) continue;
      c.getAnimations().forEach((x) => x.id === 'pxpFlip' && x.cancel());
      const an = c.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.34, 1.3, .64, 1)' });
      an.id = 'pxpFlip';
    }
  }, [orden]);
  const poner = (id: number, a: number) => {
    const l = ord.current.filter((x) => x !== id); l.splice(a, 0, id);
    rects.current = medir(); setOrden(l);
  };
  const seguir = () => {
    const x = g.current; if (!x?.clon) return;
    x.clon.style.left = `${x.x - x.offX}px`; x.clon.style.top = `${x.y - x.offY}px`; x.clon.style.rotate = inclinar(x.vx);
    const dest = (document.elementFromPoint(x.x, x.y) as HTMLElement | null)?.closest<HTMLElement>('[data-id]');
    const did = dest && ref.current?.contains(dest) ? Number(dest.dataset.id) : null;
    if (did == null || did === x.id) { x.ultimo = null; return; }
    if (did === x.ultimo) return;
    x.ultimo = did; poner(x.id, ord.current.indexOf(did));
  };
  const bucle = () => {
    const x = g.current; if (!x?.vivo) return;
    const b = 80, h = window.innerHeight, v = x.y < b ? -Math.ceil((b - x.y) / 5) : x.y > h - b ? Math.ceil((x.y - (h - b)) / 5) : 0;
    if (v) { window.scrollBy(0, v); seguir(); }
    if (performance.now() - x.lt > 60) { x.vx *= 0.8; if (x.clon) x.clon.style.rotate = inclinar(x.vx); }
    x.raf = requestAnimationFrame(bucle);
  };
  const levantar = () => {
    const x = g.current; if (!x || x.vivo) return;
    x.vivo = true; const r = x.el.getBoundingClientRect(); x.offX = x.x - r.left; x.offY = x.y - r.top;
    x.antes = [...ord.current]; x.clon = clonar(x.el, 'rounded-xl');
    setAgarre(x.id); document.documentElement.classList.add('arrastre-agarra'); document.addEventListener('touchmove', sinTocarPagina, { passive: false });
    bucle();
  };
  const quitar = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', subir); window.removeEventListener('pointercancel', subir); };
  function mover(e: globalThis.PointerEvent) {
    const x = g.current; if (!x) return;
    x.x = e.clientX; x.y = e.clientY;
    if (!x.vivo) {
      const lejos = Math.hypot(x.x - x.x0, x.y - x.y0) > 6;
      if (lejos && x.tactil) { window.clearTimeout(x.t); quitar(); g.current = null; return; }
      if (lejos) levantar();
      return;
    }
    e.preventDefault();
    const ahora = performance.now(), dt = Math.max(1, ahora - x.lt);
    x.vx = x.vx * 0.7 + ((x.x - x.lx) / dt) * 0.3; x.lx = x.x; x.lt = ahora;
    seguir();
  }
  async function subir() {
    const x = g.current; if (!x) return;
    window.clearTimeout(x.t); quitar();
    if (!x.vivo) { x.el.classList.remove('is-listo'); g.current = null; return; }
    if (x.raf) cancelAnimationFrame(x.raf);
    sinClic.current = true; window.setTimeout(() => { sinClic.current = false; }, 0);
    document.documentElement.classList.remove('arrastre-agarra'); document.removeEventListener('touchmove', sinTocarPagina);
    const real = ref.current?.querySelector(`:scope > [data-id="${x.id}"]`) ?? null;
    if (x.clon) await aterrizar(x.clon, real);
    g.current = null; setAgarre(null);
    if (ord.current.join() !== x.antes.join()) guardar(ord.current, x.antes);
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!activo || g.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
    if (!el || !ref.current?.contains(el) || (e.target as HTMLElement).closest('a, button:not([data-cuerpo]), input, select, textarea')) return;
    const tactil = e.pointerType !== 'mouse';
    const x: G = g.current = { id: Number(el.dataset.id), el, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, vivo: false, tactil, vx: 0, lx: e.clientX, lt: performance.now(), offX: 0, offY: 0, antes: [], ultimo: null };
    if (tactil) x.t = window.setTimeout(() => { if (g.current === x && !x.vivo) { el.classList.add('is-listo'); try { navigator.vibrate?.(8); } catch { /* sin vibración */ } levantar(); } }, 350);
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', subir); window.addEventListener('pointercancel', subir);
  };
  const onClickCapture = (e: { stopPropagation: () => void; preventDefault: () => void }) => { if (sinClic.current) { e.stopPropagation(); e.preventDefault(); sinClic.current = false; } };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!activo || !e.altKey || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-id]'); if (!el) return;
    e.preventDefault();
    const id = Number(el.dataset.id), i = ord.current.indexOf(id), j = /Left|Up/.test(e.key) ? i - 1 : i + 1;
    if (j < 0 || j >= ord.current.length) return;
    const antes = [...ord.current]; poner(id, j);
    const l = antes.filter((v) => v !== id); l.splice(j, 0, id); guardar(l, antes);
  };
  useEffect(() => () => { quitar(); document.documentElement.classList.remove('arrastre-agarra'); document.removeEventListener('touchmove', sinTocarPagina); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const idsRef = useRef(ids); idsRef.current = ids;
  const reponer = () => setOrden(idsRef.current);
  return { orden, ref, agarre, reponer, props: { onPointerDown, onClickCapture, onKeyDown, onDragStart: (e: { preventDefault: () => void }) => e.preventDefault() } };
}

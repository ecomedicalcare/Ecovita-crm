import type { ItemCat } from '@ecovita/shared';
import { sinMovimiento } from '@/kit';
import { AGARRA, ALZADA, CLON, CODIGO, CUANTOS, DESTELLO, DESTINO, ETIQUETA, HUECO, LISTA, RECIBE, SOBRE, SOBRE_CHIP, SOBRE_SUB, pon, quita } from './clases';

/**
 * Arrastre en tabla y mosaico (ItemArrastre de item.js, Ronda 33): el ítem se levanta (clon inclinado según la velocidad),
 * deja un hueco punteado; soltarlo sobre otro ítem le cambia el código ITM (intercambiar o correr) y soltarlo en la bandeja
 * de categorías lo clasifica (o a los seleccionados). Mouse: basta moverlo 6 px; táctil: desde el asa ⠿ o manteniendo
 * presionado ~0,35 s; Esc cancela. El clon cae en su sitio con resorte y un destello.
 */
export interface OpcArrastre {
  items: () => Map<number, ItemCat>; modo: () => 'intercambiar' | 'correr'; puedeOrdenar: () => boolean; seleccion: () => number[];
  abrirDock: (ids: number[], it: ItemCat | null) => void; cerrarDock: (zona: HTMLElement | null) => void;
  soltarCodigo: (id: number, destino: number) => void; soltarCategoria: (ids: number[], cat: number, sub: number) => void;
}
interface Agarre { el: HTMLElement; id: number; x0: number; y0: number; x: number; y: number; vivo: boolean; tactil: boolean; asa: boolean; vx: number; lx: number; lt: number;
  t?: number; offX?: number; offY?: number; ids?: number[]; clon?: HTMLElement; destino?: HTMLElement | null; zona?: HTMLElement | null; raf?: number }
const SEL = '[data-arr]';

export function engancharArrastre(cont: HTMLElement, o: OpcArrastre): () => void {
  let g: Agarre | null = null, sinClic = false;
  const marcar = (dest: HTMLElement | null) => {
    if (!g || g.destino === dest) return;
    if (g.destino) { quita(g.destino, DESTINO); g.destino.querySelector('[data-etiqueta]')?.remove(); }
    g.destino = dest;
    g.clon?.querySelector('[data-codigo-clon]')?.remove();
    if (!dest) return;
    const a = o.items().get(g.id), b = o.items().get(Number(dest.dataset.arr));
    if (!a || !b) return;
    pon(dest, DESTINO);
    const tag = document.createElement('span');
    tag.className = ETIQUETA; tag.dataset.etiqueta = '';
    tag.textContent = o.modo() === 'intercambiar' ? `⇄ pasa a ${a.codigo}` : `↕ se corre un lugar`;
    (dest.querySelector('.ck-rec__t, [data-tile-t]') ?? dest).appendChild(tag);
    const c = document.createElement('span');
    c.className = CODIGO; c.dataset.codigoClon = ''; c.textContent = `# ${b.codigo}`;
    g.clon?.appendChild(c);
  };
  let zonaAct: HTMLElement | null = null;
  const zona = (z: HTMLElement | null) => {
    if (zonaAct === z) return;
    if (zonaAct) { quita(zonaAct, zonaAct.dataset.dropSub ? SOBRE_CHIP : SOBRE); quita(zonaAct.closest('[data-dock-cat]'), SOBRE_SUB); }
    zonaAct = z;
    if (z) { pon(z, z.dataset.dropSub ? SOBRE_CHIP : SOBRE); if (z.dataset.dropSub) pon(z.closest('[data-dock-cat]'), SOBRE_SUB); }
  };
  const seguir = () => {
    if (!g?.clon) return;
    g.clon.style.left = `${g.x - (g.offX ?? 0)}px`; g.clon.style.top = `${g.y - (g.offY ?? 0)}px`;
    g.clon.style.rotate = `${Math.max(-5, Math.min(5, g.vx * 6)).toFixed(2)}deg`;
    const bajo = document.elementFromPoint(g.x, g.y) as HTMLElement | null, z = bajo?.closest<HTMLElement>('[data-drop-cat]') ?? null;
    zona(z); g.zona = z;
    if (z || !o.puedeOrdenar() || (g.ids?.length ?? 1) > 1) { marcar(null); return; }
    const d = bajo?.closest<HTMLElement>(SEL) ?? null;
    marcar(d && d !== g.el && cont.contains(d) ? d : null);
  };
  const bucle = () => {
    if (!g?.vivo) return;
    const dock = document.querySelector<HTMLElement>('[data-dock="abierta"]'), tope = dock ? dock.getBoundingClientRect().top : innerHeight, borde = 70;
    const v = g.y < borde ? -Math.ceil((borde - g.y) / 5) : g.y > tope - borde && g.y < tope ? Math.ceil((g.y - (tope - borde)) / 5) : 0;
    if (v) { scrollBy(0, v); seguir(); }
    const caja = dock?.querySelector<HTMLElement>('[data-dock-cats]');
    if (caja) { const r = caja.getBoundingClientRect();
      if (g.y >= r.top && g.y <= r.bottom) { if (g.x < r.left + 60) caja.scrollLeft -= Math.ceil((r.left + 60 - g.x) / 4); else if (g.x > r.right - 60) caja.scrollLeft += Math.ceil((g.x - (r.right - 60)) / 4); } }
    if (performance.now() - g.lt > 60 && g.clon) { g.vx *= 0.8; g.clon.style.rotate = `${Math.max(-5, Math.min(5, g.vx * 6)).toFixed(2)}deg`; }
    g.raf = requestAnimationFrame(bucle);
  };
  const levantar = () => {
    if (!g || g.vivo) return;
    g.vivo = true;
    const r = g.el.getBoundingClientRect(), sel = o.seleccion();
    g.offX = g.x - r.left; g.offY = g.y - r.top;
    g.ids = sel.includes(g.id) && sel.length > 1 ? sel : [g.id];
    const clon = g.el.cloneNode(true) as HTMLElement;
    pon(clon, CLON); quita(clon, LISTA); clon.classList.remove('is-sel');
    // las casillas no viajan con el clon (se ve el ítem, no el control)
    clon.querySelectorAll('input[type="checkbox"]').forEach((x) => { (x.closest('label') ?? x as HTMLElement).style.visibility = 'hidden'; });
    clon.removeAttribute('data-arr'); clon.removeAttribute('data-flip'); clon.setAttribute('aria-hidden', 'true');
    clon.querySelectorAll('input, button').forEach((x) => x.setAttribute('tabindex', '-1'));
    if (g.ids.length > 1) { const b = document.createElement('span'); b.className = CUANTOS; b.textContent = String(g.ids.length); clon.appendChild(b); }
    const cs = getComputedStyle(g.el);
    Object.assign(clon.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, display: cs.display,
      gridTemplateColumns: cs.gridTemplateColumns, gap: cs.gap, padding: cs.padding, alignItems: cs.alignItems });
    document.body.appendChild(clon);
    requestAnimationFrame(() => pon(clon, ALZADA));
    g.clon = clon;
    quita(g.el, LISTA); pon(g.el, HUECO);
    pon(document.documentElement, AGARRA);
    o.abrirDock(g.ids, o.items().get(g.id) ?? null);
    bucle();
  };
  const aterrizar = (clon: HTMLElement, el: HTMLElement) => new Promise<void>((ok) => {
    const fin = () => { clon.remove(); destello(el); ok(); };
    if (sinMovimiento() || !el.isConnected) { fin(); return; }
    const a = clon.getBoundingClientRect(), b = el.getBoundingClientRect();
    Object.assign(clon.style, { left: `${b.left}px`, top: `${b.top}px` });
    quita(clon, ALZADA); clon.style.rotate = '0deg';
    clon.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.34,1.4,.64,1)' }).finished.then(fin, fin);
  });
  const encoger = (clon: HTMLElement, z: HTMLElement) => new Promise<void>((ok) => {
    const fin = () => { clon.remove(); ok(); };
    if (sinMovimiento()) { fin(); return; }
    const a = clon.getBoundingClientRect(), b = z.getBoundingClientRect();
    clon.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(.15)`, opacity: 0 }],
      { duration: 360, easing: 'cubic-bezier(.55,0,.45,1)' }).finished.then(fin, fin);
  });
  const soltar = async (cancelado: boolean) => {
    const x = g;
    if (!x) return;
    quitar();
    if (x.raf) cancelAnimationFrame(x.raf);
    sinClic = true; setTimeout(() => { sinClic = false; }, 0);
    quita(document.documentElement, AGARRA);
    const z = cancelado ? null : x.zona ?? null, dest = cancelado ? null : x.destino ?? null;
    marcar(null); zona(null);
    pon(z, RECIBE);
    o.cerrarDock(z);
    g = null;
    if (z && x.clon) { await encoger(x.clon, z); quita(x.el, HUECO); o.soltarCategoria(x.ids ?? [x.id], Number(z.dataset.dropCat), Number(z.dataset.dropSub || 0)); return; }
    if (x.clon) await aterrizar(x.clon, x.el);
    quita(x.el, HUECO);
    if (dest) o.soltarCodigo(x.id, Number(dest.dataset.arr));
  };
  const mover = (e: PointerEvent) => {
    if (!g) return;
    g.x = e.clientX; g.y = e.clientY;
    if (!g.vivo) {
      const d = Math.hypot(g.x - g.x0, g.y - g.y0);
      if (g.tactil && !g.asa) { if (d > 8) cancelar(); return; }
      if (d > (g.asa ? 3 : 6)) levantar();
      return;
    }
    e.preventDefault();
    const ahora = performance.now(), dt = Math.max(1, ahora - g.lt);
    g.vx = g.vx * 0.7 + ((g.x - g.lx) / dt) * 0.3; g.lx = g.x; g.lt = ahora;
    seguir();
  };
  const subir = (e: PointerEvent) => { if (!g) return; window.clearTimeout(g.t); if (!g.vivo) { quita(g.el, LISTA); quitar(); g = null; return; } void soltar(e.type === 'pointercancel'); };
  const quitar = () => { removeEventListener('pointermove', mover); removeEventListener('pointerup', subir); removeEventListener('pointercancel', subir); };
  const cancelar = () => { if (!g) return; window.clearTimeout(g.t); quita(g.el, LISTA); quitar(); g = null; };
  const bajar = (e: PointerEvent) => {
    if (g || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const t = e.target as HTMLElement, el = t.closest<HTMLElement>(SEL);
    if (!el || !cont.contains(el)) return;
    const asa = !!t.closest('[data-asa]');
    if (!asa && t.closest('a, button, input, select, textarea, label, .ck-switch')) return;
    const tactil = e.pointerType !== 'mouse';
    const x = g = { el, id: Number(el.dataset.arr), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, vivo: false, tactil, asa, vx: 0, lx: e.clientX, lt: performance.now() } as Agarre;
    if (!tactil || asa) e.preventDefault(); // sin selección de texto al arrastrar con el mouse
    else if (tactil) x.t = window.setTimeout(() => { if (g === x && !x.vivo) { pon(el, LISTA); try { navigator.vibrate?.(8); } catch { /* nada */ } levantar(); } }, 350);
    addEventListener('pointermove', mover, { passive: false }); addEventListener('pointerup', subir); addEventListener('pointercancel', subir);
  };
  const clic = (e: MouseEvent) => {
    if (!sinClic && (e.target as HTMLElement).closest(SEL)) (document.activeElement as HTMLElement | null)?.blur?.(); if (sinClic) { e.stopPropagation(); e.preventDefault(); sinClic = false; } };
  const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && g?.vivo) void soltar(true); };
  const toque = (e: TouchEvent) => { if (g?.vivo) e.preventDefault(); };
  const nativo = (e: DragEvent) => { if ((e.target as HTMLElement).closest(SEL)) e.preventDefault(); };
  cont.addEventListener('pointerdown', bajar); cont.addEventListener('click', clic, true); cont.addEventListener('dragstart', nativo);
  document.addEventListener('keydown', tecla); document.addEventListener('touchmove', toque, { passive: false });
  return () => { cancelar(); cont.removeEventListener('pointerdown', bajar); cont.removeEventListener('click', clic, true); cont.removeEventListener('dragstart', nativo);
    document.removeEventListener('keydown', tecla); document.removeEventListener('touchmove', toque); };
}

export function destello(el: Element | null) {
  if (sinMovimiento() || !el?.isConnected) return;
  const r = el.getBoundingClientRect(), d = document.createElement('div');
  d.className = DESTELLO;
  Object.assign(d.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.appendChild(d);
  d.animate([{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.04)' }], { duration: 650, easing: 'ease-out' }).finished.then(() => d.remove(), () => d.remove());
}

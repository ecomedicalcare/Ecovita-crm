import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { LibreItem } from '../motor/tipos';
import { altoProp } from '../motor/libre';
import type { Collage } from '../useCollage';
import { aCuadro, caja, iman, lim, type Caja, type Guia } from './calc';
import type { Libre } from './useLibre';
import { cn } from '@/lib/utils';
import { conEstilo } from '../../../comun/clases';
import { CAPA, NUMERO } from '../clases';

/** Posición y cursor de cada asa de tamaño. */
const ASA: Record<string, string> = { nw: 'top-0 left-0 cursor-nwse-resize', n: 'top-0 left-1/2 cursor-ns-resize', ne: 'top-0 left-full cursor-nesw-resize', e: 'top-1/2 left-full cursor-ew-resize', se: 'top-full left-full cursor-nwse-resize', s: 'top-full left-1/2 cursor-ns-resize', sw: 'top-full left-0 cursor-nesw-resize', w: 'top-1/2 left-0 cursor-ew-resize' };

/**
 * Capa del Layout libre sobre la vista previa: clic elige (Mayús suma), arrastrar mueve con guías inteligentes y
 * cuadrícula, las 8 asas cambian el tamaño (proporción bloqueada salvo «Proporción libre»), y mientras tanto se ve la
 * posición o el tamaño en mm. Teclado: flechas 1 % (Mayús 5 %), Supr quita, Esc suelta, Ctrl+Z / Ctrl+Mayús+Z, G.
 */
const ASAS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
type Asa = (typeof ASAS)[number];
interface St { modo: 'mover' | 'tam'; id: number; asa?: Asa; x0: number; y0: number; ini: LibreItem[]; movio: boolean }
const pct = (v: number) => `${v * 100}%`;
const mm1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString('es-DO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function CapaLibre({ c, L }: { c: Collage; L: Libre }) {
  const ref = useRef<HTMLDivElement>(null), st = useRef<St | null>(null), [guias, setGuias] = useState<Guia[]>([]), [medida, setMedida] = useState<{ t: string; c: Caja } | null>(null);
  const orden = [...L.l].sort((a, b) => a.z - b.z), num = (id: number) => c.r.imagenes.indexOf(id) + 1;
  const tam = () => { const r = ref.current?.getBoundingClientRect(); return { w: r?.width || 1, h: r?.height || 1 }; };
  const texto = (k: Caja, conTam: boolean) => conTam ? `${mm1(k.w * L.mm.W)} × ${mm1(k.h * L.mm.H)} mm` : `x ${mm1(k.x * L.mm.W)} · y ${mm1(k.y * L.mm.H)} mm`;
  const bajar = (e: PointerEvent<HTMLElement>, id: number, asa?: Asa) => {
    if (e.button !== 0) return; e.stopPropagation(); e.preventDefault();
    const sel = e.shiftKey ? (L.sel.includes(id) ? L.sel.filter((x) => x !== id) : [...L.sel, id]) : L.sel.includes(id) && !asa ? L.sel : [id];
    L.setSel(sel); ref.current?.focus({ preventScroll: true }); document.documentElement.classList.add('sin-seleccion');
    st.current = { modo: asa ? 'tam' : 'mover', id, asa, x0: e.clientX, y0: e.clientY, ini: L.l.map((x) => ({ ...x, ...caja(x, L.hoja) })), movio: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const s = st.current; if (!s) return;
    const t = tam(), dx = (e.clientX - s.x0) / t.w, dy = (e.clientY - s.y0) / t.h;
    if (!s.movio && Math.hypot(e.clientX - s.x0, e.clientY - s.y0) < 4) return;
    if (!s.movio) { s.movio = true; L.guardar(); }
    const ini = (id: number) => s.ini.find((x) => x.id === id)!;
    if (s.modo === 'mover') {
      const sel = L.sel.length ? L.sel : [s.id], p = ini(s.id);
      let mx = dx, my = dy, g: Guia[] = [];
      if (L.cuadricula) { mx = aCuadro(p.x + dx) - p.x; my = aCuadro(p.y + dy) - p.y; }
      else { const im = iman({ ...p, x: p.x + dx, y: p.y + dy }, s.ini.filter((x) => !sel.includes(x.id)), 6 / t.w, 6 / t.h); mx += im.dx; my += im.dy; g = im.guias; }
      setGuias(g);
      c.ponerLibre(L.l.map((x) => (sel.includes(x.id) ? { ...x, x: ini(x.id).x + mx, y: ini(x.id).y + my, h: ini(x.id).h } : x)));
      setMedida({ t: texto({ ...p, x: p.x + mx, y: p.y + my }, false), c: { ...p, x: p.x + mx, y: p.y + my } });
      return;
    }
    const o = ini(s.id), a = s.asa!, izq = a.includes('w'), der = a.includes('e'), arr = a.startsWith('n'), aba = a.startsWith('s');
    let x = o.x, y = o.y, w = o.w, h = o.h;
    if (der) w = o.w + dx; if (izq) { w = o.w - dx; x = o.x + dx; }
    if (aba) h = o.h + dy; if (arr) { h = o.h - dy; y = o.y + dy; }
    if (L.cuadricula) { if (der) w = aCuadro(x + w) - x; if (izq) { const nx = aCuadro(x); w += x - nx; x = nx; } if (aba) h = aCuadro(y + h) - y; if (arr) { const ny = aCuadro(y); h += y - ny; y = ny; } }
    w = Math.max(0.03, w); h = Math.max(0.03, h);
    if (!o.libre) { // proporción bloqueada: manda el lado que se tira (en las esquinas, el ancho)
      const a2 = c.ar(o.id);
      if ((arr || aba) && !(izq || der)) w = (h * L.hoja.H * a2) / L.hoja.W;
      h = altoProp(w, a2, L.hoja.W, L.hoja.H);
      if (izq) x = o.x + o.w - w; if (arr) y = o.y + o.h - h;
      if (!(izq || der)) x = o.x + (o.w - w) / 2; if (!(arr || aba)) y = o.y + (o.h - h) / 2;
    }
    c.ponerLibre(L.l.map((z) => (z.id === s.id ? { ...z, x, y, w, h } : z)));
    setMedida({ t: `${texto({ x, y, w, h }, true)}${o.libre ? '' : ' · proporción bloqueada'}`, c: { x, y, w, h } });
  };
  const subir = () => { st.current = null; setGuias([]); setMedida(null); document.documentElement.classList.remove('sin-seleccion'); };
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) L.rehacer(); else L.deshacer(); return; }
    if (mod && k === 'y') { e.preventDefault(); e.stopPropagation(); L.rehacer(); return; }
    if (!mod && k === 'g') { e.preventDefault(); L.setCuadricula(!L.cuadricula); return; }
    if (e.key === 'Escape' && L.sel.length) { e.preventDefault(); e.stopPropagation(); L.setSel([]); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && L.sel.length) { e.preventDefault(); L.guardar(); L.sel.forEach((id) => c.alternar(id)); L.setSel([]); return; }
    const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (f && L.sel.length) { e.preventDefault(); const p = e.shiftKey ? 0.05 : 0.01; L.aplicar((l) => l.map((x) => (L.sel.includes(x.id) ? { ...x, x: lim(x.x + f[0]! * p, -0.5, 1.2), y: lim(x.y + f[1]! * p, -0.5, 1.2) } : x))); }
  };
  return (
    <div ref={ref} className={cn(CAPA, 'outline-none select-none', L.cuadricula && 'cuadricula-libre')} tabIndex={0} role="application" aria-label="Layout libre: elige una imagen para moverla o cambiar su tamaño"
      onPointerMove={mover} onPointerUp={subir} onPointerCancel={subir} onKeyDown={tecla} onPointerDown={(e) => { if (e.target === e.currentTarget) L.setSel([]); }}>
      {orden.map((x) => { const k = caja(x, L.hoja), s = L.sel.includes(x.id);
        return <div key={x.id} className={cn('absolute cursor-move touch-none rounded-xs border border-dashed border-primary/45 transition-colors hover:border-primary motion-reduce:transition-none', s && 'border-2 border-solid border-primary ring-3 ring-primary/25')} ref={conEstilo({ left: pct(k.x), top: pct(k.y), width: pct(k.w), height: pct(k.h) })} onPointerDown={(e) => bajar(e, x.id)}
          aria-label={`Imagen ${num(x.id)}`}>{s && L.sel.length === 1 && ASAS.map((a) => <span key={a} className={cn('absolute z-2 -mt-1.5 -ml-1.5 size-3 touch-none rounded-xs border-2 border-primary bg-white shadow-sm pointer-coarse:-mt-2.5 pointer-coarse:-ml-2.5 pointer-coarse:size-5', ASA[a])} onPointerDown={(e) => bajar(e, x.id, a)} />)}<b className={cn(NUMERO, 'pointer-events-none absolute top-1 left-1 opacity-90')}>{num(x.id)}</b></div>; })}
      {guias.map((g, i) => <i key={i} className={cn('guia-libre pointer-events-none absolute z-3', g.eje === 'x' ? 'inset-y-0 w-px' : 'inset-x-0 h-px')} ref={conEstilo(g.eje === 'x' ? { left: pct(g.v) } : { top: pct(g.v) })} />)}
      {medida && <span className="pointer-events-none absolute z-4 -translate-x-1/2 translate-y-2 rounded-md bg-visor-velo px-2 py-1 text-2xs font-bold whitespace-nowrap text-visor-texto tabular-nums" ref={conEstilo({ left: pct(medida.c.x + medida.c.w / 2), top: pct(medida.c.y + medida.c.h) })}>{medida.t}</span>}
    </div>
  );
}

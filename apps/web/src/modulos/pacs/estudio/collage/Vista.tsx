import { useEffect, useMemo, useRef, useState } from 'react';
import { Icono } from '@/kit';
import { crearFuente } from './motor/calidad';
import { dims, pintar } from './motor/lamina';
import type { Disposicion } from './motor/tipos';
import { CELDA0 } from './motor/tipos';
import type { Collage } from './useCollage';
import { useLibre } from './libre/useLibre';
import { CapaLibre } from './libre/CapaLibre';
import { BarraLibre } from './libre/BarraLibre';
import { cn } from '@/lib/utils';
import { conEstilo } from '../../comun/clases';
import { AYUDA, BARRA, BOTON, BOTON_ON, CAPA, COLUMNA, HOJA, ITEM, MENSAJE } from './clases';

/**
 * Vista previa = la lámina final reducida (misma geometría), dibujada a la densidad de la pantalla para que se vea
 * nítida. Capa interactiva encima: clic elige una imagen (mini barra: girar, encuadre, brillo/contraste, invertir,
 * principal, reemplazar, quitar); arrastrar una sobre otra las INTERCAMBIA; en la Pila, un clic la trae al frente.
 */
export function Vista({ c }: { c: Collage }) {
  const caja = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const [d, setD] = useState<Disposicion | null>(null), [selA, setSelA] = useState<number | null>(null), [ancho, setAncho] = useState(600);
  const L = useLibre(c), libre = c.r.estilo === 'libre' && !!c.r.libre;
  const sel = libre ? (L.sel.length === 1 ? L.sel[0]! : null) : selA, setSel = (id: number | null) => (libre ? L.setSel(id ? [id] : []) : setSelA(id));
  const [arr, setArr] = useState<{ id: number; x: number; y: number; sobre: number | null } | null>(null);
  const fuente = useMemo(() => crearFuente(64), []);
  const ids = c.pags[c.pag] ?? [], desde = c.pags.slice(0, c.pag).reduce((t, x) => t + x.length, 0), { W, H } = dims(c.r);
  useEffect(() => { const el = caja.current; if (!el) return; const ro = new ResizeObserver(() => setAncho(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, []);
  useEffect(() => {
    if (!cv.current || !ids.length) { setD(null); return; }
    const lado = Math.min(2400, Math.round(Math.max(ancho, (ancho * H) / W) * Math.min(2, window.devicePixelRatio || 1)));
    setD(pintar(cv.current, c.r, ids, c.imgs, c.info, desde, Math.max(300, lado), fuente));
  }, [c.r, c.imgs, ids.join(','), ancho, desde]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => fuente.vaciar(), [fuente]);
  const cw = cv.current?.width || 1, ch = cv.current?.height || 1, pct = (v: number, t: number) => `${(v / t) * 100}%`;
  const ce = sel ? c.r.celdas[String(sel)] ?? CELDA0 : CELDA0, quedan = c.fuentes.filter((a) => !c.r.imagenes.includes(a.id));
  const B = ({ ico, t, fn, on }: { ico: string; t: string; fn: () => void; on?: boolean }) => <button type="button" className={cn(BOTON, on && BOTON_ON)} title={t} aria-label={t} onClick={fn}><Icono n={ico} /></button>;
  const soltar = () => { if (arr?.sobre && arr.sobre !== arr.id) c.intercambiar(arr.id, arr.sobre); else if (arr && c.r.estilo === 'pila') c.poner({ pilaOrden: [...c.r.pilaOrden.filter((x) => x !== arr.id), arr.id] }); setArr(null); };
  return (
    <div className={COLUMNA}>
      {libre && <BarraLibre c={c} L={L} />}
      <div ref={(el) => { caja.current = el; conEstilo({ aspectRatio: `${W} / ${H}`, width: `min(100%, calc(min(64vh, 42rem) * ${(W / H).toFixed(4)}))` })(el); }} className={cn(HOJA, c.r.fondo === 'transparente' && 'fondo-transparente')}>
        {!ids.length ? <div className={MENSAJE}><Icono n="images" /> Elige 1 o más imágenes</div> : <canvas ref={cv} className="block size-full" aria-label="Vista previa del collage" />}
        {d && libre && <CapaLibre c={c} L={L} />}
        {d && !libre && <div className={CAPA} onPointerUp={soltar} onPointerLeave={() => setArr(null)}>
          {d.items.map((it) => <button key={it.id} type="button" aria-label={`Imagen ${it.n + 1 + desde}`} aria-pressed={sel === it.id}
            className={cn(ITEM, sel === it.id && 'border-primary ring-3 ring-primary/30', arr?.sobre === it.id && arr.id !== it.id && 'collage-destino', arr?.id === it.id && 'cursor-grabbing opacity-70')}
            ref={conEstilo({ left: pct(it.f.x, cw), top: pct(it.f.y, ch), width: pct(it.f.w, cw), height: pct(it.f.h, ch), transform: it.ang ? `rotate(${it.ang}rad)` : '' })}
            onPointerDown={(ev) => { setSel(it.id); setArr({ id: it.id, x: ev.clientX, y: ev.clientY, sobre: null }); }}
            onPointerEnter={() => arr && setArr({ ...arr, sobre: it.id })}
            onKeyDown={(ev) => { if (ev.altKey && (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft')) { ev.preventDefault(); c.mover(it.id, c.r.imagenes.indexOf(it.id) + (ev.key === 'ArrowRight' ? 1 : -1)); } }} />)}
        </div>}
      </div>
      {sel && c.r.imagenes.includes(sel) && <div className={BARRA} role="toolbar" aria-label="Imagen elegida">
        <B ico="rotate-cw" t="Girar 90°" fn={() => c.celda(sel, { rot: (ce.rot + 90) % 360 })} />
        <B ico="zoom-in" t="Acercar el encuadre" fn={() => c.celda(sel, { zoom: ce.zoom + 0.25 })} />
        <B ico="zoom-out" t="Alejar el encuadre" fn={() => c.celda(sel, { zoom: ce.zoom - 0.25 })} />
        <B ico="arrow-left" t="Encuadre a la izquierda" fn={() => c.celda(sel, { ox: ce.ox - 0.25 })} /><B ico="arrow-right" t="Encuadre a la derecha" fn={() => c.celda(sel, { ox: ce.ox + 0.25 })} />
        <B ico="arrow-up" t="Encuadre arriba" fn={() => c.celda(sel, { oy: ce.oy - 0.25 })} /><B ico="arrow-down" t="Encuadre abajo" fn={() => c.celda(sel, { oy: ce.oy + 0.25 })} />
        <B ico="sun" t="Más brillo" fn={() => c.celda(sel, { bri: ce.bri + 10 })} /><B ico="moon" t="Menos brillo" fn={() => c.celda(sel, { bri: ce.bri - 10 })} />
        <B ico="droplet" t="Más contraste" fn={() => c.celda(sel, { con: ce.con + 10 })} /><B ico="contrast" t="Invertir" on={ce.inv} fn={() => c.celda(sel, { inv: !ce.inv })} />
        <B ico="star" t="Hacerla principal (primera)" fn={() => c.mover(sel, 0)} /><B ico="rotate-ccw" t="Restablecer los ajustes de esta imagen" fn={() => c.celda(sel, { ...CELDA0 })} />
        {quedan.length > 0 && <select className="ck-select min-h-9 w-auto min-w-36" aria-label="Reemplazar por" value="" onChange={(ev) => { const n = Number(ev.target.value); if (n) { c.reemplazar(sel, n); setSel(n); } }}>
          <option value="">Reemplazar…</option>{quedan.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select>}
        <B ico="x" t="Quitar del collage" fn={() => { c.alternar(sel); setSel(null); }} />
        <small className={AYUDA}>Arrastra una imagen sobre otra para intercambiarlas · Alt + ← → la mueve. El archivo original no cambia.</small>
      </div>}
      {c.pags.length > 1 && <div className="flex items-center justify-center gap-2 text-sm font-bold"><button type="button" className="ck-iconbtn" aria-label="Página anterior" disabled={c.pag === 0} onClick={() => c.setPag(c.pag - 1)}><Icono n="chevron-left" /></button>
        <span>Página {c.pag + 1} de {c.pags.length}</span><button type="button" className="ck-iconbtn" aria-label="Página siguiente" disabled={c.pag >= c.pags.length - 1} onClick={() => c.setPag(c.pag + 1)}><Icono n="chevron-right" /></button></div>}
    </div>
  );
}

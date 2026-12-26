import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { MODALIDAD_PACS, type CategoriaPacs, type DatosPlantillasPacs, type ModalidadPacs } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, abrirMenu, confirmar, nf, toast, type ItemMenu } from '@/kit';
import * as api from '../api';
import { cn } from '@/lib/utils';
import { conVar } from '../comun/clases';
import { aterrizar, clonar, inclinar, sinTocarPagina } from './arrastre';
import { catDe } from './usePlantillas';
import { COLORES, sinTildes } from './util';
import { Input } from '@/components/ui/input';

/**
 * Clasificar estudios (Clasif de pacs-plantillas.js): «Sin categoría» y una columna por categoría de la modalidad. Los
 * tipos de estudio se pasan ARRASTRÁNDOLOS a su columna, o tocándolos y eligiendo «Mover a…»; se guarda al momento y sus
 * plantillas (las de hoy y las nuevas) quedan en esa categoría. Aquí mismo se crean, renombran y eliminan categorías.
 */
/** Estudio que se arrastra entre columnas (o se toca para «Mover a…»). */
const FICHA = 'flex w-full cursor-grab touch-pan-y items-center gap-2 rounded-md border border-border bg-card p-2 text-left text-sm font-semibold text-foreground outline-none select-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-12';
interface P { d: DatosPlantillasPacs; modalidad: ModalidadPacs; tipos: string[]; onCerrar: () => void; cambio: () => void }
const error = (e: unknown) => toast('error', e instanceof Error ? e.message : String(e));
interface G { tipo: string; el: HTMLElement; x0: number; y0: number; x: number; y: number; vivo: boolean; tactil: boolean; vx: number; lx: number; lt: number; offX: number; offY: number; clon?: HTMLElement; col: number | null; t?: number }

export function Clasificar({ d, modalidad: m, tipos: catalogo, onCerrar, cambio }: P) {
  const cats = d.categorias.filter((c) => c.modalidad === m).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const [mapa, setMapa] = useState<Record<string, number>>(() => ({ ...(d.tipoCat[m] ?? {}) })), [nuevo, setNuevo] = useState(''), [sobre, setSobre] = useState<number | null>(null);
  useEffect(() => { setMapa({ ...(d.tipoCat[m] ?? {}) }); }, [d, m]);
  const g = useRef<G | null>(null), sinClic = useRef(false), kan = useRef<HTMLDivElement>(null);
  const nPl: Record<string, number> = {}; d.plantillas.filter((p) => p.modalidad === m).forEach((p) => { nPl[p.tipo] = (nPl[p.tipo] ?? 0) + 1; });
  const tipos = [...new Set([...catalogo, ...Object.keys(nPl).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'es'));
  const catTipo = (t: string) => { const c = mapa[t] ?? catDe(d, m, t); return cats.some((x) => x.id === c) ? c : 0; };

  const mover = async (t: string, cat: number) => {
    const antes = catTipo(t); if (cat === antes) return;
    setMapa((x) => ({ ...x, [t]: cat }));
    try { const r = await api.enviar('clasificar_estudio', { modalidad: m, tipo_estudio: t, categoria_id: cat }); toast('ok', r.msg ?? 'Estudio clasificado.'); cambio(); }
    catch (e) { setMapa((x) => ({ ...x, [t]: antes })); error(e); }
  };
  const nombreOk = (v: string, propio = 0) => (v.trim().length < 2 ? 'Escribe al menos 2 letras.' : cats.some((c) => c.id !== propio && sinTildes(c.nombre) === sinTildes(v.trim())) ? 'Ya existe esa categoría.' : '');
  const crear = async () => {
    const malo = nombreOk(nuevo); if (malo) { toast('warn', malo); return; }
    const usados = new Set(cats.map((c) => c.color)), color = COLORES.find((c) => !usados.has(c)) ?? COLORES[cats.length % COLORES.length]!;
    try { const r = await api.enviar('guardar_categoria', { id: 0, modalidad: m, nombre: nuevo.trim(), color }); toast('ok', r.msg ?? 'Categoría creada.'); setNuevo(''); cambio(); } catch (e) { error(e); }
  };
  const renombrar = async (c: CategoriaPacs) => {
    const r = await confirmar({ icon: 'question', title: 'Renombrar categoría', input: 'text', inputValue: c.nombre, inputLabel: `Categoría de plantillas de ${MODALIDAD_PACS[m].l}`,
      inputAttributes: { maxlength: '100' }, confirmButtonText: 'Guardar', inputValidator: (v: string) => nombreOk(v, c.id) || undefined });
    const v = String(r.value ?? '').trim(); if (!r.isConfirmed || !v || v === c.nombre) return;
    try { const x = await api.enviar('guardar_categoria', { id: c.id, nombre: v, color: c.color }); toast('ok', x.msg ?? 'Categoría renombrada.'); cambio(); } catch (e) { error(e); }
  };
  const color = async (c: CategoriaPacs, col: string) => { try { await api.enviar('guardar_categoria', { id: c.id, nombre: c.nombre, color: col }); cambio(); } catch (e) { error(e); } };
  const eliminar = async (c: CategoriaPacs) => {
    const n = tipos.filter((t) => catTipo(t) === c.id).length;
    if (!(await confirmar({ title: '¿Eliminar la categoría?', text: `«${c.nombre}»: ${n ? `${n === 1 ? 'su estudio pasa' : `sus ${n} estudios pasan`} a «Sin categoría».` : 'no tiene estudios.'} Las plantillas no se tocan.`, confirmButtonText: 'Eliminar categoría', confirmButtonColor: 'danger' })).isConfirmed) return;
    try { const x = await api.enviar('eliminar_categoria', { id: c.id }); toast('ok', x.msg ?? 'Categoría eliminada.'); cambio(); } catch (e) { error(e); }
  };
  const menuCat = (b: HTMLElement, c: CategoriaPacs) => abrirMenu(b, [{ ico: 'pencil', txt: 'Renombrar', fn: () => void renombrar(c) },
    { ico: 'droplet', txt: 'Cambiar color', fn: () => void color(c, COLORES[(COLORES.indexOf(c.color) + 1) % COLORES.length]!) }, '-',
    { ico: 'trash-2', txt: 'Eliminar categoría', danger: true, fn: () => void eliminar(c) }] as ItemMenu[]);
  const menuMover = (b: HTMLElement, t: string) => {
    const actual = catTipo(t), items: ItemMenu[] = cats.filter((c) => c.id !== actual).map((c) => ({ ico: 'folder', txt: `Mover a ${c.nombre}`, fn: () => void mover(t, c.id) }));
    if (actual) items.push({ ico: 'x', txt: 'Quitar de su categoría', fn: () => void mover(t, 0) });
    if (!items.length) { toast('info', 'Crea primero una categoría.'); return; }
    abrirMenu(b, items);
  };

  /* Arrastre de estudios entre columnas (el mismo efecto de las tarjetas) */
  const quitar = () => { window.removeEventListener('pointermove', mov); window.removeEventListener('pointerup', subir); window.removeEventListener('pointercancel', subir); };
  const levantar = () => {
    const x = g.current; if (!x || x.vivo) return;
    x.vivo = true; const r = x.el.getBoundingClientRect(); x.offX = x.x - r.left; x.offY = x.y - r.top;
    x.clon = clonar(x.el, 'rounded-md'); x.el.classList.add('arrastre-hueco'); document.documentElement.classList.add('arrastre-agarra'); document.addEventListener('touchmove', sinTocarPagina, { passive: false });
  };
  function mov(e: globalThis.PointerEvent) {
    const x = g.current; if (!x) return; x.x = e.clientX; x.y = e.clientY;
    if (!x.vivo) { const lejos = Math.hypot(x.x - x.x0, x.y - x.y0) > 6; if (lejos && x.tactil) { window.clearTimeout(x.t); quitar(); g.current = null; return; } if (lejos) levantar(); return; }
    e.preventDefault();
    const dt = Math.max(1, performance.now() - x.lt); x.vx = x.vx * 0.7 + ((x.x - x.lx) / dt) * 0.3; x.lx = x.x; x.lt = performance.now();
    if (x.clon) { x.clon.style.left = `${x.x - x.offX}px`; x.clon.style.top = `${x.y - x.offY}px`; x.clon.style.rotate = inclinar(x.vx); }
    const col = (document.elementFromPoint(x.x, x.y) as HTMLElement | null)?.closest<HTMLElement>('[data-cat]');
    x.col = col && kan.current?.contains(col) ? Number(col.dataset.cat) : null; setSobre(x.col);
  }
  async function subir() {
    const x = g.current; if (!x) return; window.clearTimeout(x.t); quitar(); g.current = null;
    if (!x.vivo) return;
    sinClic.current = true; window.setTimeout(() => { sinClic.current = false; }, 0);
    document.documentElement.classList.remove('arrastre-agarra'); document.removeEventListener('touchmove', sinTocarPagina); setSobre(null);
    if (x.col != null && x.col !== catTipo(x.tipo)) { x.clon?.remove(); x.el.classList.remove('arrastre-hueco'); await mover(x.tipo, x.col); return; }
    x.el.classList.remove('arrastre-hueco'); if (x.clon) await aterrizar(x.clon, x.el);
  }
  const bajar = (e: PointerEvent<HTMLDivElement>) => {
    if (g.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tipo]'); if (!el) return;
    const x: G = g.current = { tipo: el.dataset.tipo ?? '', el, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, vivo: false, tactil: e.pointerType !== 'mouse', vx: 0, lx: e.clientX, lt: performance.now(), offX: 0, offY: 0, col: null };
    if (x.tactil) x.t = window.setTimeout(() => { if (g.current === x && !x.vivo) levantar(); }, 350);
    window.addEventListener('pointermove', mov); window.addEventListener('pointerup', subir); window.addEventListener('pointercancel', subir);
  };
  useEffect(() => () => { quitar(); document.documentElement.classList.remove('arrastre-agarra'); document.removeEventListener('touchmove', sinTocarPagina); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const columna = (c: CategoriaPacs | null) => {
    const id = c?.id ?? 0, l = tipos.filter((t) => catTipo(t) === id);
    return (
      <section key={id} data-cat={id} ref={conVar('--cc', c?.color ?? 'var(--ck-muted)')}
        className={cn('flex max-h-120 min-w-56 flex-1 flex-col rounded-xl border-2 border-border bg-muted transition-colors', !c && 'border-dashed bg-transparent', sobre === id && 'columna-sobre')}>
        <header className="flex items-center gap-2 border-b border-dashed border-border p-2 pl-4 text-sm">
          <i className="size-2 flex-none rounded-full punto-categoria" aria-hidden="true" /><b className="min-w-0 flex-1 leading-tight break-words">{c?.nombre ?? 'Sin categoría'}</b>
          <span className="flex-none rounded-full bg-card px-2 text-2xs font-bold">{nf(l.length)}</span>
          {c && <BotonIcono icono="ellipsis-vertical" etiqueta={`Opciones de ${c.nombre}`} onClick={(e) => menuCat(e.currentTarget, c)} />}</header>
        <div className="grid min-h-16 gap-2 overflow-y-auto p-2">{l.length ? l.map((t) => (
          <button key={t} type="button" data-tipo={t} className={FICHA} onClick={(e) => { if (!sinClic.current) menuMover(e.currentTarget, t); }}>
            <Icono n="grip-vertical" className="size-4 flex-none text-muted-foreground" /><span className="min-w-0 flex-1 leading-snug break-words">{t}</span>
            {nPl[t] ? <span className="flex-none rounded-full bg-muted px-2 text-2xs font-bold text-muted-foreground" title={`${nPl[t]} ${nPl[t] === 1 ? 'plantilla' : 'plantillas'}`}>{nf(nPl[t]!)}</span> : null}</button>))
          : <p className="m-0 rounded-md border-2 border-dashed border-border p-4 text-center text-xs text-muted-foreground">{c ? 'Suelta aquí los estudios' : 'Todos los estudios tienen categoría'}</p>}</div>
      </section>
    );
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Clasificar estudios" subtitulo={`${MODALIDAD_PACS[m].l} · ${nf(tipos.length)} ${tipos.length === 1 ? 'tipo' : 'tipos'} de estudio`} icono="folder-tree" tamano="xl"
      pie={<><span className="mr-auto inline-flex items-center gap-2 text-xs text-muted-foreground [&>svg]:size-3.5"><Icono n="info" /> Las categorías son solo de Plantillas PACS: Ítems no cambia.</span><Boton variante="primary" onClick={onCerrar}>Listo</Boton></>}>
      <p className="m-0 mb-4 flex gap-2 text-sm leading-relaxed text-muted-foreground [&_b]:text-foreground [&>svg]:mt-1 [&>svg]:size-4 [&>svg]:flex-none">{cats.length ? <><Icono n="hand" /> Arrastra cada estudio a su categoría, o tócalo y elige <b>Mover a…</b>. Se guarda al momento y sus plantillas, las de hoy y las nuevas, quedan en esa categoría.</>
        : <><Icono n="info" /> Esta modalidad todavía no tiene categorías. Crea la primera (por ejemplo «Sonografías de rutina» o «Doppler») y arrastra los estudios a ella.</>}</p>
      <form className="mb-4 flex gap-2 max-sm:flex-col" onSubmit={(e) => { e.preventDefault(); void crear(); }}>
        <Input className="min-w-0 flex-1" value={nuevo} maxLength={100} onChange={(e) => setNuevo(e.target.value)} placeholder="Nueva categoría (ej.: Doppler)" aria-label="Nombre de la nueva categoría" />
        <Boton type="submit" variante="soft" icono="folder-plus" disabled={nuevo.trim().length < 2}>Nueva categoría</Boton>
      </form>
      <div className="flex items-start gap-4 overflow-x-auto pb-2" ref={kan} onPointerDown={bajar}>{columna(null)}{cats.map(columna)}</div>
    </Modal>
  );
}

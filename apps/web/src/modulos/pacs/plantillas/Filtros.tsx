import { useLayoutEffect, useRef, useState } from 'react';
import type { CategoriaPacs } from '@ecovita/shared';
import { Boton, Icono, nf } from '@/kit';
import type { Filtros as F } from './usePlantillas';
import './seg.css';

/**
 * Filtros del administrador de plantillas, como en el CRM: barra de categorías con su conteo y «Clasificar estudios»;
 * buscador; tipo de estudio agrupado por categoría; Todas / Normal / Patológica con su conteo (fijo: no cambia de
 * tamaño al elegir, con la píldora que se desliza) y estado. «Quitar filtros» siempre ocupa su lugar.
 */
type Clas = F['clas'];
export interface OpSeg { v: string; t: string; ico?: string; k: string; n: number }
const CLAS: Omit<OpSeg, 'n'>[] = [
  { v: 'todas', t: 'Todas', k: '#0891b2' }, { v: 'normal', t: 'Normal', ico: 'circle-check', k: '#059669' }, { v: 'patologica', t: 'Patológica', ico: 'triangle-alert', k: '#d97706' }];

/** Selector de color (px-seg del CRM): partes iguales con su conteo; la píldora del color elegido se desliza y el ancho no cambia. */
export function SegColor({ opciones, valor, onCambiar, etiqueta, className = '' }: { opciones: OpSeg[]; valor: string; onCambiar: (v: string) => void; etiqueta: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null), [ind, setInd] = useState<{ x: number; w: number } | null>(null), k = opciones.find((c) => c.v === valor)?.k ?? '#0891b2';
  useLayoutEffect(() => {
    const medir = () => { const b = ref.current?.querySelector<HTMLElement>('[aria-checked="true"]'); if (b) setInd({ x: b.offsetLeft, w: b.offsetWidth }); };
    medir(); const ro = new ResizeObserver(medir); if (ref.current) ro.observe(ref.current); return () => ro.disconnect();
  }, [valor]);
  const n = opciones.length;
  return (
    <div ref={ref} className={`pxp-seg ${className}`} role="radiogroup" aria-label={etiqueta} style={{ ['--k' as string]: k, ['--n' as string]: n }}
      onKeyDown={(e) => { const i = opciones.findIndex((c) => c.v === valor), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); onCambiar(opciones[(i + d + n) % n]!.v); } }}>
      {ind && <i className="pxp-seg__pill" style={{ transform: `translateX(${ind.x}px)`, width: ind.w }} aria-hidden="true" />}
      {opciones.map((c) => (
        <button key={c.v} type="button" role="radio" aria-checked={c.v === valor} tabIndex={c.v === valor ? 0 : -1} onClick={() => onCambiar(c.v)} style={{ ['--k' as string]: c.k }}>
          {c.ico && <Icono n={c.ico} />}<span>{c.t}</span><b>{nf(c.n)}</b>
        </button>
      ))}
    </div>
  );
}
export const FiltroClas = ({ valor, n, onCambiar }: { valor: Clas; n: Record<Clas, number>; onCambiar: (v: Clas) => void }) =>
  <SegColor etiqueta="Clasificación" valor={valor} onCambiar={(v) => onCambiar(v as Clas)} opciones={CLAS.map((c) => ({ ...c, n: n[c.v as Clas] }))} />;

export function BarraCategorias({ cats, n, base, valor, onCambiar, clasificar }: { cats: CategoriaPacs[]; n: Record<string, number>; base: number; valor: string; onCambiar: (v: string) => void; clasificar: () => void }) {
  const chip = (v: string, nom: string, cnt: number, color: string, ico?: boolean) => (
    <button key={v || 'todas'} type="button" role="radio" aria-checked={valor === v} className={`pxp-cat${cnt ? '' : ' is-cero'}`} style={{ ['--cc' as string]: color }} onClick={() => onCambiar(v)}>
      {ico ? <Icono n="layers" /> : <i className="pxp-cat__dot" />}{nom} <b>{nf(cnt)}</b></button>);
  return (
    <div className="pxp-catbar">
      <div className="pxp-cats" role="radiogroup" aria-label="Categoría">
        {chip('', 'Todas', base, '#0891b2', true)}
        {cats.map((c) => chip(String(c.id), c.nombre, n[String(c.id)] ?? 0, c.color))}
        {cats.length > 0 && (n['0'] ?? 0) > 0 && chip('0', 'Sin categoría', n['0'] ?? 0, '#64748b')}
      </div>
      <Boton variante="soft" tamano="sm" icono="folder-tree" onClick={clasificar}>Clasificar estudios</Boton>
    </div>
  );
}

interface PF { f: F; q: string; setQ: (v: string) => void; poner: (o: Partial<F>) => void; limpiar: () => void; hay: boolean; n: Record<Clas, number>; tipos: { grupo: string; items: [string, number][] }[] }
export function Filtros({ f, q, setQ, poner, limpiar, hay, n, tipos }: PF) {
  const opt = ([t, c]: [string, number]) => <option key={t} value={t}>{t} ({nf(c)})</option>;
  return (
    <section className="ck-card pxp-fil" role="search">
      <div className="ck-search pxp-fil__q"><Icono n="search" /><input type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, tipo o texto de la plantilla…" aria-label="Buscar plantillas" autoComplete="off" /></div>
      <div className="pxp-fil__mas">
        <select className="ck-select" value={f.tipo} onChange={(e) => poner({ tipo: e.target.value })} aria-label="Tipo de estudio">
          <option value="">Todos los tipos</option>
          {tipos.map((g) => (g.grupo ? <optgroup key={g.grupo} label={g.grupo}>{g.items.map(opt)}</optgroup> : g.items.map(opt)))}
        </select>
        <FiltroClas valor={f.clas} n={n} onCambiar={(v) => poner({ clas: v })} />
        <select className="ck-select" value={f.estado} onChange={(e) => poner({ estado: e.target.value as F['estado'] })} aria-label="Estado">
          <option value="">Activas e inactivas</option><option value="1">Solo activas</option><option value="0">Solo inactivas</option></select>
        <button type="button" className="ck-iconbtn" disabled={!hay} onClick={() => { setQ(''); limpiar(); }} title="Quitar filtros" aria-label="Quitar filtros"><Icono n="filter-x" /></button>
      </div>
    </section>
  );
}

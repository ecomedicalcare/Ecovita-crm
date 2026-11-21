import { useEffect, useRef } from 'react';
import { Icono, useScrollHint } from '@/kit';

/** Fichas de categoría (ivCats) dentro de la tarjeta de filtros: «Todas» + cada categoría con su ícono, color y conteo. */
export function CategoriasInv({ cats, activa, elegir }: { cats: { c: string; n: number; ico: string; color: string }[]; activa: string; elegir: (c: string) => void }) {
  const host = useRef<HTMLDivElement>(null), fila = useRef<HTMLDivElement>(null);
  const pista = useScrollHint(fila, host);
  useEffect(() => { pista.current?.actualizar(); pista.current?.revelar(fila.current?.querySelector<HTMLElement>('.is-on')); }, [activa, cats.length, pista]);
  const total = cats.reduce((t, x) => t + x.n, 0);
  return (
    <div className="iv-cats" ref={host}>
      <div className="iv-cats__fila" ref={fila} role="group" aria-label="Categorías">
        <button type="button" className={`iv-chip iv-chip--todas${!activa ? ' is-on' : ''}`} aria-pressed={!activa} onClick={() => elegir('')}>Todas <b>{total}</b></button>
        {cats.map((x) => (
          <button key={x.c} type="button" className={`iv-chip${activa.toLowerCase() === x.c.toLowerCase() ? ' is-on' : ''}`} style={{ ['--k' as string]: x.color }}
            aria-pressed={activa === x.c} onClick={() => elegir(activa === x.c ? '' : x.c)}><Icono n={x.ico} />{x.c} <b>{x.n}</b></button>))}
      </div>
    </div>
  );
}

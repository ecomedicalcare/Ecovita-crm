import { useEffect, useRef } from 'react';
import { useScrollHint } from '@/kit';
import { colorCat } from './util';

/**
 * Carrusel de categorías dentro de la tarjeta de filtros (pedido de Carlos): «Todas» + cada categoría con su conteo,
 * flechas a los lados (las del kit), rueda del mouse o deslizar con el dedo, y la elegida siempre a la vista.
 */
export function Categorias({ cats, activa, elegir }: { cats: { c: string; n: number }[]; activa: string; elegir: (c: string) => void }) {
  const host = useRef<HTMLDivElement>(null), fila = useRef<HTMLDivElement>(null);
  const pista = useScrollHint(fila, host);
  useEffect(() => { pista.current?.actualizar(); pista.current?.revelar(fila.current?.querySelector<HTMLElement>('.is-on')); }, [activa, cats.length, pista]);
  const total = cats.reduce((t, x) => t + x.n, 0);
  return (
    <div className="vd-cats" ref={host}>
      <div className="vd-cats__fila" ref={fila} role="group" aria-label="Categorías">
        <button type="button" className={`vd-chip vd-chip--todas${!activa ? ' is-on' : ''}`} aria-pressed={!activa} onClick={() => elegir('')}>Todas <b>{total}</b></button>
        {cats.map((x) => (
          <button key={x.c} type="button" className={`vd-chip${activa === x.c ? ' is-on' : ''}`} style={{ ['--k' as string]: colorCat(x.c) }} aria-pressed={activa === x.c}
            onClick={() => elegir(activa === x.c ? '' : x.c)}><i />{x.c} <b>{x.n}</b></button>))}
      </div>
    </div>
  );
}

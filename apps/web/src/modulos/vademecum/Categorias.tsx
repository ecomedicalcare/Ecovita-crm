import { useEffect, useRef } from 'react';
import { useScrollHint } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { colorCat } from './util';

/**
 * Carrusel de categorías dentro de la tarjeta de filtros (pedido de Carlos): «Todas» + cada categoría con su conteo,
 * flechas a los lados (las del kit), rueda del mouse o deslizar con el dedo, y la elegida siempre a la vista.
 */
export function Categorias({ cats, activa, elegir }: { cats: { c: string; n: number }[]; activa: string; elegir: (c: string) => void }) {
  const host = useRef<HTMLDivElement>(null), fila = useRef<HTMLDivElement>(null);
  const pista = useScrollHint(fila, host);
  useEffect(() => { pista.current?.actualizar(); pista.current?.revelar(fila.current?.querySelector<HTMLElement>('[aria-pressed="true"]')); }, [activa, cats.length, pista]);
  const total = cats.reduce((t, x) => t + x.n, 0);
  return (
    <div className="relative border-t border-dashed border-border pt-4" ref={host}>
      <div className="scroll-oculto flex gap-2 overflow-x-auto scroll-smooth p-0.5" ref={fila} role="group" aria-label="Categorías">
        <Chip seleccionado={!activa} contador={total} onClick={() => elegir('')}>Todas</Chip>
        {cats.map((x) => <Chip key={x.c} seleccionado={activa === x.c} color={colorCat(x.c)} contador={x.n} onClick={() => elegir(activa === x.c ? '' : x.c)}>{x.c}</Chip>)}
      </div>
    </div>
  );
}

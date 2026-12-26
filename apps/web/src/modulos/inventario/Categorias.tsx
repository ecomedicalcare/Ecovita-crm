import { useEffect, useRef } from 'react';
import { useScrollHint } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';

/** Fichas de categoría dentro de la tarjeta de filtros: «Todas» y cada categoría con su ícono, color y conteo. */
export function CategoriasInv({ cats, activa, elegir }: { cats: { c: string; n: number; ico: string; color: string }[]; activa: string; elegir: (c: string) => void }) {
  const host = useRef<HTMLDivElement>(null), fila = useRef<HTMLDivElement>(null);
  const pista = useScrollHint(fila, host);
  useEffect(() => { pista.current?.actualizar(); pista.current?.revelar(fila.current?.querySelector<HTMLElement>('[aria-pressed="true"]')); }, [activa, cats.length, pista]);
  const total = cats.reduce((t, x) => t + x.n, 0);
  return (
    <div className="relative border-t border-dashed border-border pt-4" ref={host}>
      <div className="flex gap-2 overflow-x-auto scroll-oculto scroll-smooth p-0.5" ref={fila} role="group" aria-label="Categorías">
        <Chip seleccionado={!activa} contador={total} onClick={() => elegir('')}>Todas</Chip>
        {cats.map((x) => {
          const on = activa.toLowerCase() === x.c.toLowerCase();
          return <Chip key={x.c} seleccionado={on} icono={x.ico} color={x.color} contador={x.n} onClick={() => elegir(on ? '' : x.c)}>{x.c}</Chip>;
        })}
      </div>
    </div>
  );
}

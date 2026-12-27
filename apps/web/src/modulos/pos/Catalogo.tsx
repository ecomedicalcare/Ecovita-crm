import { useMemo, useRef, useState } from 'react';
import { CajaBusqueda, Icono, PestanasGoo, Vacio } from '@/kit';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { FOCO } from '@/components/ecognia/tonos';
import { urlArchivo } from '@/lib/archivos';
import { fmt } from './Cifras';
import type { ItemPos } from './api';

/**
 * Catálogo del POS: buscador grande, familias de Ítems como pestañas y tarjetas para el dedo. Tocar agrega una unidad;
 * mantener pulsado (o clic derecho / Mayús+Intro) abre la línea para cambiar la cantidad o el precio.
 */
const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const MANTENER_MS = 480;
/** Rejilla de tarjetas (también la del esqueleto mientras carga, para que nada salte). */
export const GRILLA = 'm-0 grid list-none grid-cols-pos-catalogo gap-4 p-0 max-md:grid-cols-pos-catalogo-movil max-md:gap-2 max-xs:grid-cols-2 xxs:grid-cols-1';
/** Tarjeta para el dedo: se hunde al tocarla y, con mouse, sube un poco al pasar (sin hover en táctil). */
const TARJETA = cn('pos-tactil relative flex size-full cursor-pointer flex-col gap-2 rounded-2xl border bg-card p-2 text-left text-foreground shadow-elev-1 transition duration-200 ease-suave active:scale-97 motion-reduce:transition-none',
  'pointer-fine:hover:shadow-elev-2 pointer-fine:hover:border-primary/40 animable:pointer-fine:hover:-translate-y-1', FOCO);

export function Catalogo({ items, categorias, enRecibo, oculto, onAgregar, onMantener }: {
  /** En el celular, mientras se ve el recibo. */
  oculto: boolean; items: ItemPos[]; categorias: { id: number; nombre: string }[]; enRecibo: Map<number, number>;
  onAgregar: (it: ItemPos, desde: HTMLElement) => void; onMantener: (it: ItemPos) => void;
}) {
  const [q, setQ] = useState(''), [fam, setFam] = useState('todo');
  const pestanas = useMemo(() => [{ valor: 'todo', etiqueta: 'Todo', icono: 'layout-grid' }, ...categorias.map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))], [categorias]);
  const vistos = useMemo(() => {
    const t = sinTildes(q.trim());
    return items.filter((i) => (fam === 'todo' || String(i.categoria_id) === fam) && (!t || sinTildes(`${i.nombre} ${i.codigo}`).includes(t)));
  }, [items, q, fam]);
  const tiempo = useRef(0), largo = useRef(false);
  const bajar = (it: ItemPos) => { largo.current = false; tiempo.current = window.setTimeout(() => { largo.current = true; navigator.vibrate?.(12); onMantener(it); }, MANTENER_MS); };
  const soltar = () => window.clearTimeout(tiempo.current);

  return (
    <section className={cn('flex min-w-0 flex-col gap-4', oculto && 'max-md:hidden')} aria-label="Catálogo de servicios">
      <CajaBusqueda clase="flex-none">
        <Input data-pos-busca className="min-h-12 pl-10 text-base" type="search" value={q} placeholder="Buscar servicio o código" aria-label="Buscar en el catálogo" onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && vistos.length === 1) { e.preventDefault(); onAgregar(vistos[0]!, e.currentTarget); setQ(''); } }} />
      </CajaBusqueda>
      {categorias.length > 0 && <PestanasGoo pestanas={pestanas} activa={fam} onCambiar={setFam} etiqueta="Familias del catálogo" />}
      {!vistos.length ? <Vacio icono="search-x" titulo="Nada coincide" detalle={q ? `No hay servicios con «${q}» en esta familia.` : 'Esta familia no tiene servicios activos.'} /> : (
        <ul className={GRILLA}>
          {vistos.map((it) => {
            const img = urlArchivo(it.imagen), n = enRecibo.get(it.id) ?? 0;
            return (
              <li key={it.id}><button type="button" className={cn(TARJETA, n ? 'border-primary' : 'border-border')} aria-label={`${it.nombre}, RD$ ${fmt(it.precio)}${n ? `, ${n} en el recibo` : ''}`}
                onPointerDown={() => bajar(it)} onPointerUp={soltar} onPointerLeave={soltar} onPointerCancel={soltar}
                onContextMenu={(e) => { e.preventDefault(); soltar(); if (!largo.current) onMantener(it); largo.current = true; }}
                onKeyDown={(e) => { if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); onMantener(it); } }}
                onClick={(e) => { if (largo.current) { largo.current = false; return; } onAgregar(it, e.currentTarget); }}>
                <span className="grid aspect-4/3 min-h-18 w-full flex-none place-items-center overflow-hidden rounded-md bg-primary/10 text-primary dark:text-primary-claro [&_img]:size-full [&_img]:object-cover [&>svg]:size-10" aria-hidden="true">{img ? <img src={img} alt="" loading="lazy" draggable={false} /> : <Icono n={it.tipo === 'producto' ? 'package' : 'stethoscope'} />}</span>
                <span className="line-clamp-3 leading-tight font-semibold wrap-anywhere">{it.nombre}</span>
                <span className="mt-auto font-bold tabular-nums"><small className="font-semibold text-muted-foreground">RD$</small> {fmt(it.precio)}{it.itbis > 0 && <em className="text-xs font-semibold text-muted-foreground not-italic"> + ITBIS</em>}</span>
                {n > 0 && <span className="absolute top-2 right-2 grid h-7 min-w-7 place-items-center rounded-full bg-primary px-2 text-sm font-bold text-primary-foreground animable:animate-pos-pop" aria-hidden="true">{n % 1 ? n.toFixed(2) : n}</span>}
              </button></li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

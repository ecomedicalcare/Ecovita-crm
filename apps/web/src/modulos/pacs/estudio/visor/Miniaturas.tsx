import { useEffect, useRef } from 'react';
import type { ArchivoPacs } from '@ecovita/shared';
import { Deslizable, Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { useImagen } from './imagenes';

const MARCA = 'absolute top-1 grid size-5 place-items-center rounded-md bg-visor-velo [&>svg]:size-3';

/** Tira de miniaturas del visor (la elegida se ve centrada); los PDF muestran su ícono y los collages su marca. */
function Mini({ a, on, i, elegir }: { a: ArchivoPacs; on: boolean; i: number; elegir: () => void }) {
  const u = useImagen(a.es_imagen ? a.id : null), ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (on) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }, [on]);
  return (
    <button ref={ref} type="button" role="option" aria-selected={on} className={cn('relative grid size-18 flex-none cursor-pointer place-items-center overflow-hidden rounded-lg border-2 bg-visor-miniatura p-0 text-visor-tenue outline-none focus-visible:ring-2 focus-visible:ring-visor-activo [&>img]:size-full [&>img]:object-cover [&>svg]:size-5',
        on ? 'border-visor-activo ring-3 ring-visor-activo/25' : 'border-transparent hover:border-visor-activo/50', !a.es_imagen && 'gap-0.5 text-2xs')}
      title={a.es_collage ? 'Collage de imágenes' : a.nombre || `Imagen ${i + 1}`} aria-label={a.es_collage ? 'Collage de imágenes' : a.nombre || `Imagen ${i + 1}`} onClick={elegir}>
      {a.es_imagen ? (u && u !== 'error' ? <img src={u} alt="" loading="lazy" /> : <Icono n={u === 'error' ? 'image-off' : 'loader'} />) : <><Icono n="file-text" /><b>PDF</b></>}
      {a.es_collage && <span className={cn(MARCA, 'left-1')}><Icono n="layout-grid" /></span>}
      {a.video && <span className={cn(MARCA, 'bottom-1 right-1 top-auto')} title="Clip en video"><Icono n="play" /></span>}
      {a.equipo && <span className={cn(MARCA, 'bottom-1 left-1 top-auto')} title={`Llegó sola del equipo ${a.equipo}`}><Icono n="scan-line" /></span>}
      {a.clave && <span className={cn(MARCA, 'right-1 text-visor-marca')} title="Imagen clave"><Icono n="star" /></span>}
    </button>
  );
}

export function Miniaturas({ lista, idx, elegir }: { lista: ArchivoPacs[]; idx: number; elegir: (i: number) => void }) {
  if (!lista.length) return null;
  return <Deslizable className="scroll-oculto flex gap-2 overflow-x-auto px-4 pt-2 pb-4" role="listbox" aria-label="Miniaturas">{lista.map((a, i) => <Mini key={a.id} a={a} i={i} on={i === idx} elegir={() => elegir(i)} />)}</Deslizable>;
}

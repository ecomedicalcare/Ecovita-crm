import { useEffect, useRef } from 'react';
import type { ArchivoPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import { useImagen } from './imagenes';

/** Tira de miniaturas del visor (la elegida se ve centrada); los PDF muestran su ícono y los collages su marca. */
function Mini({ a, on, i, elegir }: { a: ArchivoPacs; on: boolean; i: number; elegir: () => void }) {
  const u = useImagen(a.es_imagen ? a.id : null), ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (on) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }, [on]);
  return (
    <button ref={ref} type="button" role="option" aria-selected={on} className={`px-thumb${on ? ' is-on' : ''}${a.es_imagen ? '' : ' px-thumb--doc'}`}
      title={a.es_collage ? 'Collage de imágenes' : a.nombre || `Imagen ${i + 1}`} onClick={elegir}>
      {a.es_imagen ? (u && u !== 'error' ? <img src={u} alt="" loading="lazy" /> : <Icono n={u === 'error' ? 'image-off' : 'loader'} />) : <><Icono n="file-text" /><b>PDF</b></>}
      {a.es_collage && <span className="px-thumb__tag"><Icono n="layout-grid" /></span>}
      {a.clave && <span className="px-thumb__key" title="Imagen clave"><Icono n="star" /></span>}
    </button>
  );
}

export function Miniaturas({ lista, idx, elegir }: { lista: ArchivoPacs[]; idx: number; elegir: (i: number) => void }) {
  if (!lista.length) return null;
  return <div className="px-thumbs" role="listbox" aria-label="Miniaturas">{lista.map((a, i) => <Mini key={a.id} a={a} i={i} on={i === idx} elegir={() => elegir(i)} />)}</div>;
}

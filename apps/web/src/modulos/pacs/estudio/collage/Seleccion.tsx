import { useState } from 'react';
import type { ArchivoPacs } from '@ecovita/shared';
import { Icono, clasesBoton } from '@/kit';
import { useImagen } from '../visor/imagenes';
import type { Collage } from './useCollage';
import { cn } from '@/lib/utils';
import { MINI, MINI_ON, NUMERO, ORDEN, ORDEN_FILA } from './clases';

/** Imágenes del estudio para elegir (toque = entra o sale) y el orden de las elegidas (arrastrar o ← →). */
function Mini({ a, on, n, fn, falla }: { a: ArchivoPacs; on: boolean; n: number; fn: () => void; falla: boolean }) {
  const u = useImagen(a.id);
  return (
    <button type="button" className={cn(MINI, on && MINI_ON)} aria-pressed={on} title={a.nombre} onClick={fn}>
      {u && u !== 'error' ? <img src={u} alt="" loading="lazy" /> : <Icono n={u === 'error' || falla ? 'image-off' : 'loader'} />}
      {on && <b className={cn(NUMERO, 'absolute top-1 left-1')}>{n}</b>}
    </button>
  );
}

export function Seleccion({ c }: { c: Collage }) {
  const [arr, setArr] = useState<number | null>(null);
  if (!c.fuentes.length) return <p className="m-0 text-muted-foreground">Este estudio no tiene imágenes para armar un collage.</p>;
  const todas = c.r.imagenes.length >= c.fuentes.filter((a) => !c.fallan.includes(a.id)).length;
  return (
    <div>
      <div className="flex items-center justify-between gap-2"><h4>Imágenes · {c.r.imagenes.length} de {c.fuentes.length}</h4>
        <button type="button" className={clasesBoton('ghost', 'sm')} onClick={() => c.poner({ imagenes: todas ? [] : c.fuentes.filter((a) => !c.fallan.includes(a.id)).map((a) => a.id) })}>{todas ? 'Quitar todas' : 'Elegir todas'}</button></div>
      <div className="grid grid-cols-5 gap-1.5 max-lg:grid-cols-8 max-sm:grid-cols-5">{c.fuentes.map((a) => <Mini key={a.id} a={a} on={c.r.imagenes.includes(a.id)} n={c.r.imagenes.indexOf(a.id) + 1} falla={c.fallan.includes(a.id)} fn={() => c.alternar(a.id)} />)}</div>
      {c.r.imagenes.length > 1 && <>
        <h4>Orden <small className="normal-case">arrastra o usa ← →</small></h4>
        <ol className={ORDEN}>{c.r.imagenes.map((id, i) => { const a = c.fuentes.find((x) => x.id === id); return (
          <li key={id} draggable className={cn(ORDEN_FILA, arr === id && 'opacity-50')} onDragStart={() => setArr(id)} onDragEnd={() => setArr(null)}
            onDragOver={(e) => e.preventDefault()} onDrop={() => { if (arr != null && arr !== id) c.mover(arr, i); setArr(null); }}>
            <span className={cn(NUMERO, 'size-6')}>{i + 1}</span><span className="min-w-0 flex-1 truncate">{a?.nombre ?? `Imagen ${i + 1}`}</span>
            <button type="button" className="ck-iconbtn" aria-label="Antes" disabled={i === 0} onClick={() => c.mover(id, i - 1)}><Icono n="chevron-left" /></button>
            <button type="button" className="ck-iconbtn" aria-label="Después" disabled={i === c.r.imagenes.length - 1} onClick={() => c.mover(id, i + 1)}><Icono n="chevron-right" /></button>
          </li>); })}</ol></>}
    </div>
  );
}

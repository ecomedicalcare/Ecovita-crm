import { useState } from 'react';
import type { ArchivoPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import { useImagen } from '../visor/imagenes';
import type { Collage } from './useCollage';

/** Imágenes del estudio para elegir (toque = entra o sale) y el orden de las elegidas (arrastrar o ← →). */
function Mini({ a, on, n, fn, falla }: { a: ArchivoPacs; on: boolean; n: number; fn: () => void; falla: boolean }) {
  const u = useImagen(a.id);
  return (
    <button type="button" className={`pcc-mini${on ? ' is-on' : ''}`} aria-pressed={on} title={a.nombre} onClick={fn}>
      {u && u !== 'error' ? <img src={u} alt="" loading="lazy" /> : <Icono n={u === 'error' || falla ? 'image-off' : 'loader'} />}
      {on && <b className="pcc-mini__n">{n}</b>}
    </button>
  );
}

export function Seleccion({ c }: { c: Collage }) {
  const [arr, setArr] = useState<number | null>(null);
  if (!c.fuentes.length) return <p className="ck-muted">Este estudio no tiene imágenes para armar un collage.</p>;
  const todas = c.r.imagenes.length >= c.fuentes.filter((a) => !c.fallan.includes(a.id)).length;
  return (
    <div className="pcc-sel">
      <div className="pcc-sel__h"><h4>Imágenes · {c.r.imagenes.length} de {c.fuentes.length}</h4>
        <button type="button" className="ck-btn ck-btn--ghost ck-btn--xs" onClick={() => c.poner({ imagenes: todas ? [] : c.fuentes.filter((a) => !c.fallan.includes(a.id)).map((a) => a.id) })}>{todas ? 'Quitar todas' : 'Elegir todas'}</button></div>
      <div className="pcc-minis">{c.fuentes.map((a) => <Mini key={a.id} a={a} on={c.r.imagenes.includes(a.id)} n={c.r.imagenes.indexOf(a.id) + 1} falla={c.fallan.includes(a.id)} fn={() => c.alternar(a.id)} />)}</div>
      {c.r.imagenes.length > 1 && <>
        <h4>Orden <small className="ck-muted">arrastra o usa ← →</small></h4>
        <ol className="pcc-orden">{c.r.imagenes.map((id, i) => { const a = c.fuentes.find((x) => x.id === id); return (
          <li key={id} draggable className={arr === id ? 'is-arr' : ''} onDragStart={() => setArr(id)} onDragEnd={() => setArr(null)}
            onDragOver={(e) => e.preventDefault()} onDrop={() => { if (arr != null && arr !== id) c.mover(arr, i); setArr(null); }}>
            <span className="pcc-orden__n">{i + 1}</span><span className="pcc-orden__t">{a?.nombre ?? `Imagen ${i + 1}`}</span>
            <button type="button" className="ck-iconbtn" aria-label="Antes" disabled={i === 0} onClick={() => c.mover(id, i - 1)}><Icono n="chevron-left" /></button>
            <button type="button" className="ck-iconbtn" aria-label="Después" disabled={i === c.r.imagenes.length - 1} onClick={() => c.mover(id, i + 1)}><Icono n="chevron-right" /></button>
          </li>); })}</ol></>}
    </div>
  );
}

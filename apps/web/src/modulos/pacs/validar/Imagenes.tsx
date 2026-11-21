import { useEffect, useState } from 'react';
import type { ValidarPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import { urlImagen } from '../pdf/publico';

/**
 * Imágenes del estudio en la verificación pública: collages y placas con su vencimiento; ampliar con flechas, teclado y
 * deslizando; descargar cada una o todas en un ZIP. Si vencieron, solo se avisa.
 */
const I = ({ n }: { n: string }) => <Icono n={n} className="vc-i" />;

export function Imagenes({ token, v, avisar }: { token: string; v: ValidarPacs; avisar: (m: string) => void }) {
  const [i, setI] = useState<number | null>(null), [zip, setZip] = useState(false), lista = v.imagenes;
  const mover = (d: number) => setI((x) => (x === null ? x : (x + d + lista.length) % lista.length));
  useEffect(() => {
    if (i === null) return;
    const t = (e: KeyboardEvent) => { if (e.key === 'Escape') setI(null); if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1); };
    window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  let x0 = 0;
  if (v.imagenes_vencidas) return <section className="vc-sec"><h2 className="vc-sec__t"><I n="images" /> Imágenes</h2><div className="vc-aviso"><I n="timer-off" /><div>Las imágenes de este estudio ya no están disponibles en línea (vencieron{v.imagenes_expiran ? ` el ${v.imagenes_expiran}` : ''}). Solicítalas al centro.</div></div></section>;
  if (!lista.length) return null;
  const bajarZip = async () => { setZip(true); avisar(''); try { const m = await import('../pdf/publico'); await m.zipImagenes(token, v); } catch (e) { avisar(e instanceof Error ? e.message : 'No se pudo preparar el ZIP.'); } finally { setZip(false); } };
  const a = i === null ? null : lista[i];
  return (
    <section className="vc-sec"><h2 className="vc-sec__t"><I n="images" /> Imágenes <span className="vc-tag vc-tag--soft">{lista.length}</span></h2>
      {v.imagenes_expiran && <p className="vp-exp"><I n="alarm-clock" /> Disponibles en línea hasta el <b>{v.imagenes_expiran}</b>. Descárgalas antes de esa fecha.</p>}
      <div className="vp-imgs">{lista.map((x, n) => <button key={x.id} type="button" className={`vp-img${x.collage ? ' is-col' : ''}`} onClick={() => setI(n)} aria-label={`Ampliar ${x.collage ? 'collage' : `imagen ${n + 1}`}`}>
        <img src={urlImagen(token, x.id)} alt="" loading="lazy" decoding="async" />{x.collage && <span>Collage</span>}</button>)}</div>
      {lista.some((x) => !x.collage) && <div className="vc-acts vp-acts"><button type="button" className="vc-btn" disabled={zip} onClick={() => void bajarZip()}><I n="archive" /> {zip ? 'Preparando el ZIP…' : 'Descargar todas (ZIP)'}</button></div>}
      {a && <div className="vp-lb" role="dialog" aria-modal="true" aria-label="Imagen ampliada" onClick={(e) => e.target === e.currentTarget && setI(null)}
        onTouchStart={(e) => { x0 = e.touches[0]?.clientX ?? 0; }} onTouchEnd={(e) => { const dx = (e.changedTouches[0]?.clientX ?? 0) - x0; if (Math.abs(dx) > 50) mover(dx < 0 ? 1 : -1); }}>
        <button type="button" className="vp-lb__x" aria-label="Cerrar" onClick={() => setI(null)}><I n="x" /></button>
        {lista.length > 1 && <button type="button" className="vp-lb__nav is-prev" aria-label="Anterior" onClick={() => mover(-1)}><I n="chevron-left" /></button>}
        <figure><img src={urlImagen(token, a.id)} alt="" /><figcaption>{(i ?? 0) + 1} de {lista.length} · <a href={urlImagen(token, a.id, true)} download>Descargar</a></figcaption></figure>
        {lista.length > 1 && <button type="button" className="vp-lb__nav is-next" aria-label="Siguiente" onClick={() => mover(1)}><I n="chevron-right" /></button>}
      </div>}
    </section>
  );
}

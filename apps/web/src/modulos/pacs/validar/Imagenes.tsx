import { useEffect, useState } from 'react';
import type { ValidarPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Aviso } from '@/components/ecognia/Bloques';
import { EtiquetaValidacion, SeccionValidacion } from '@/components/ecognia/Validacion';
import { cn } from '@/lib/utils';
import { urlImagen, type AccesoPacs } from '../pdf/publico';

/**
 * Imágenes del estudio en la verificación pública: collages y placas con su vencimiento; ampliar con flechas, teclado y
 * deslizando; descargar cada una o todas en un ZIP. Si vencieron, solo se avisa.
 */
const REDONDO = 'grid size-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 focus-visible:ring-3 focus-visible:ring-white/60 outline-none';

export function Imagenes({ token, v, avisar }: { token: AccesoPacs; v: ValidarPacs; avisar: (m: string) => void }) {
  const [i, setI] = useState<number | null>(null), [zip, setZip] = useState(false), lista = v.imagenes;
  const mover = (d: number) => setI((x) => (x === null ? x : (x + d + lista.length) % lista.length));
  useEffect(() => {
    if (i === null) return;
    const t = (e: KeyboardEvent) => { if (e.key === 'Escape') setI(null); if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1); };
    window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  let x0 = 0;
  if (v.imagenes_vencidas) return <SeccionValidacion icono="images" titulo="Imágenes">
    <Aviso tono="aviso" icono="timer-off">Las imágenes de este estudio ya no están disponibles en línea (vencieron{v.imagenes_expiran ? ` el ${v.imagenes_expiran}` : ''}). Solicítalas al centro.</Aviso>
  </SeccionValidacion>;
  if (!lista.length) return null;
  const bajarZip = async () => { setZip(true); avisar(''); try { const m = await import('../pdf/publico'); await m.zipImagenes(token, v); } catch (e) { avisar(e instanceof Error ? e.message : 'No se pudo preparar el ZIP.'); } finally { setZip(false); } };
  const a = i === null ? null : lista[i];
  return (
    <SeccionValidacion icono="images" titulo="Imágenes" extra={<EtiquetaValidacion suave>{lista.length}</EtiquetaValidacion>}>
      {v.imagenes_expiran && <p className="m-0 mb-3 flex items-center gap-1.5 text-sm text-muted-foreground"><Icono n="alarm-clock" className="size-4 flex-none" /><span>Disponibles en línea hasta el <b className="text-foreground">{v.imagenes_expiran}</b>. Descárguelas antes de esa fecha.</span></p>}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {lista.map((x, n) => <button key={x.id} type="button" onClick={() => setI(n)} aria-label={`Ampliar ${x.collage ? 'collage' : `imagen ${n + 1}`}`}
          className={cn('relative aspect-square overflow-hidden rounded-lg border bg-noche-2 p-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50', x.collage ? 'border-primary' : 'border-border')}>
          <img src={urlImagen(token, x.id)} alt="" loading="lazy" decoding="async" className="block size-full object-cover" />
          {x.collage && <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold text-white">Collage</span>}
        </button>)}
      </div>
      {lista.some((x) => !x.collage) && <Button variant="outline" size="lg" className="mt-3 max-sm:w-full" disabled={zip} onClick={() => void bajarZip()}><Icono n="archive" /> {zip ? 'Preparando el ZIP…' : 'Descargar todas (ZIP)'}</Button>}
      {a && <div role="dialog" aria-modal="true" aria-label="Imagen ampliada" onClick={(e) => e.target === e.currentTarget && setI(null)}
        onTouchStart={(e) => { x0 = e.touches[0]?.clientX ?? 0; }} onTouchEnd={(e) => { const dx = (e.changedTouches[0]?.clientX ?? 0) - x0; if (Math.abs(dx) > 50) mover(dx < 0 ? 1 : -1); }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-4 pt-16 pb-20 sm:px-18 sm:pb-6">
        <button type="button" aria-label="Cerrar" onClick={() => setI(null)} className={cn(REDONDO, 'absolute top-3 right-3')}><Icono n="x" className="size-5" /></button>
        {lista.length > 1 && <button type="button" aria-label="Anterior" onClick={() => mover(-1)} className={cn(REDONDO, 'absolute bottom-4 left-4 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2')}><Icono n="chevron-left" className="size-5" /></button>}
        <figure className="m-0 flex max-h-full max-w-full flex-col items-center gap-2">
          <img src={urlImagen(token, a.id)} alt="" className="min-h-0 max-w-full flex-1 rounded-md object-contain" />
          <figcaption className="text-sm text-white/80">{(i ?? 0) + 1} de {lista.length} · <a href={urlImagen(token, a.id, true)} download className="text-white underline">Descargar</a></figcaption>
        </figure>
        {lista.length > 1 && <button type="button" aria-label="Siguiente" onClick={() => mover(1)} className={cn(REDONDO, 'absolute right-4 bottom-4 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2')}><Icono n="chevron-right" className="size-5" /></button>}
      </div>}
    </SeccionValidacion>
  );
}

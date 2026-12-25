import { useEffect, useState } from 'react';
import { Boton, Icono } from '@/kit';
import { cn } from '@/lib/utils';

/**
 * El escaneo a la vista: el recorte del documento en un visor con las 4
 * esquinas del acento y una línea que lo barre mientras se lee; al terminar, un parpadeo, las esquinas se cierran y sale
 * «Listo» con su ✓ (o una cinta de aviso si no se pudo leer). Sin animaciones (prefers-reduced-motion) queda quieto.
 */
export type EstadoEscaneo = 'leyendo' | 'listo' | 'mal';
interface Props {
  img: HTMLCanvasElement;
  estado: EstadoEscaneo;
  texto: string;
  pct?: number;
  onManual: () => void;
}

export function Escaneo({ img, estado, texto, pct, onManual }: Props) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let u = '';
    img.toBlob((b) => b && setUrl((u = URL.createObjectURL(b))), 'image/jpeg', 0.85);
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [img]);
  return (
    <div data-estado={estado} role="status" aria-live="polite" className="grid justify-items-center gap-3 pt-1 pb-2 text-center">
      <div className="lec-visor relative w-full max-w-104 overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: `${img.width} / ${img.height}` }}>
        {url && <img src={url} alt="" className="block size-full object-cover" />}
        {(['a', 'b', 'c', 'd'] as const).map((q) => <i key={q} data-parte="esquina" data-q={q} className="lec-esquina" />)}
        <i data-parte="linea" aria-hidden="true" className="absolute inset-x-3.5 top-3 z-2 h-0.75 rounded-sm bg-primary animable:animate-lec-barre" />
        <i data-parte="destello" aria-hidden="true" className="pointer-events-none absolute inset-0 z-3 bg-white opacity-0" />
        <i data-parte="cinta" aria-hidden="true" className="absolute inset-0 z-3 rounded-2xl opacity-0 transition-opacity" />
        {estado === 'listo' && <span className="absolute top-1/2 left-1/2 z-4 inline-flex -translate-1/2 items-center gap-1.5 rounded-full bg-ok py-2 pr-4 pl-3 font-extrabold text-white shadow-card animable:animate-lec-sello"><Icono n="check" /> Listo</span>}
      </div>
      <p className="m-0 flex max-w-prose items-center justify-center gap-2 font-bold">
        <span aria-hidden="true" className={cn('grid size-5.5 flex-none place-items-center rounded-full', estado === 'listo' ? 'bg-ok text-white' : estado === 'mal' ? 'bg-aviso text-black' : 'ring-2 ring-primary/40 ring-inset')}>
          {estado === 'listo' ? <Icono n="check" /> : estado === 'mal' ? <Icono n="x" /> : <i className="size-1.5 rounded-full bg-primary animable:animate-lec-punto" />}
        </span>
        {estado === 'listo' ? 'Listo: datos leídos. Pasando a verificarlos…' : estado === 'mal' ? 'No se pudieron leer los datos: escríbelos a mano.' : texto}
      </p>
      {estado === 'leyendo' && pct !== undefined && pct > 0 && pct < 100 && <progress max={100} value={pct} className="h-2 w-full max-w-70 accent-primary">{pct} %</progress>}
      {estado === 'leyendo' && <Boton onClick={onManual}>Escribir los datos a mano</Boton>}
    </div>
  );
}

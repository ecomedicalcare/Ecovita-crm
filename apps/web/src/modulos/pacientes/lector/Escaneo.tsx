import { useEffect, useState } from 'react';
import { Boton, Icono } from '@/kit';
import '@/kit/estilos/modulos/pacientes-lector.css';

/**
 * El escaneo a la vista (inspirado en el lector de Albarán · Moxen): el recorte del documento en un visor con las 4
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
    <div className={`lec-scan is-${estado}`} role="status" aria-live="polite">
      <div className="lec-scan__visor" style={{ aspectRatio: `${img.width} / ${img.height}` }}>
        {url && <img src={url} alt="" />}
        <i className="lec-scan__esq a" /><i className="lec-scan__esq b" /><i className="lec-scan__esq c" /><i className="lec-scan__esq d" />
        <i className="lec-scan__linea" aria-hidden="true" />
        <i className="lec-scan__flash" aria-hidden="true" />
        <i className="lec-scan__cinta" aria-hidden="true" />
        {estado === 'listo' && <span className="lec-scan__sello"><Icono n="check" /> Listo</span>}
      </div>
      <p className="lec-scan__msg">
        <span className="lec-scan__i" aria-hidden="true">{estado === 'listo' ? <Icono n="check" /> : estado === 'mal' ? <Icono n="x" /> : null}</span>
        {estado === 'listo' ? 'Listo: datos leídos. Pasando a verificarlos…' : estado === 'mal' ? 'No se pudieron leer los datos: escríbelos a mano.' : texto}
      </p>
      {estado === 'leyendo' && pct !== undefined && pct > 0 && pct < 100 && <progress className="lec-leyendo__barra" max={100} value={pct}>{pct} %</progress>}
      {estado === 'leyendo' && <Boton onClick={onManual}>Escribir los datos a mano</Boton>}
    </div>
  );
}

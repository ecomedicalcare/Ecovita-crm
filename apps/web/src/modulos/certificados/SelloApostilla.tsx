import { useId } from 'react';
import './apostilla.css';

/**
 * Sello «APOSTILLADO» (pedido de Carlos): cae como un sello de tinta sobre el certificado. `estado` = «pendiente» (va al
 * MIREX: sello punteado y tenue) o «listo» (ya apostillado). `tam` en px; `animar` repite la caída al montarse.
 */
export function SelloApostilla({ estado = 'listo', tam = 92, fecha, animar = true, className = '' }:
  { estado?: 'pendiente' | 'listo'; tam?: number; fecha?: string; animar?: boolean; className?: string }) {
  const id = `ap-arco${useId().replace(/:/g, '')}`;
  return (
    <span className={`ap-sello ap-sello--${estado}${animar ? ' is-anim' : ''} ${className}`} style={{ ['--ap-t' as string]: `${tam}px` }}
      role="img" aria-label={estado === 'listo' ? 'Apostillado por el MIREX' : 'Pendiente de apostillar en el MIREX'}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs><path id={id} d="M50 50 m-37 0 a37 37 0 1 1 74 0 a37 37 0 1 1 -74 0" /></defs>
        <circle cx="50" cy="50" r="47" className="ap-sello__aro" />
        <circle cx="50" cy="50" r="30" className="ap-sello__aro ap-sello__aro--in" />
        <text className="ap-sello__arco"><textPath href={`#${id}`} startOffset="0">REPÚBLICA DOMINICANA · MIREX · REPÚBLICA DOMINICANA · MIREX ·</textPath></text>
        <text x="50" y="47" className="ap-sello__t">{estado === 'listo' ? 'APOSTILLADO' : 'APOSTILLAR'}</text>
        <text x="50" y="59" className="ap-sello__s">{estado === 'listo' ? (fecha ? `★ ${fecha} ★` : '★ ★ ★') : 'PENDIENTE'}</text>
      </svg>
    </span>
  );
}

/** Miniatura del certificado con el sello encima (vista previa del modal, del detalle y de la plantilla de correo). */
export function HojaSellada({ estado, numero, fecha, destino }: { estado: 'pendiente' | 'listo' | null; numero?: string; fecha?: string; destino?: string | null }) {
  return (
    <div className="ap-hoja" aria-hidden={estado ? undefined : true}>
      <i className="ap-hoja__l ap-hoja__l--acc" /><i className="ap-hoja__l" /><i className="ap-hoja__l ap-hoja__l--86" /><i className="ap-hoja__l ap-hoja__l--70" />
      <i className="ap-hoja__firma" />
      {numero && <small className="ap-hoja__num">{numero}</small>}
      {destino && <small className="ap-hoja__dest">✈ {destino}</small>}
      {estado && <SelloApostilla key={estado} estado={estado} fecha={fecha} tam={78} className="ap-hoja__sello" />}
    </div>
  );
}

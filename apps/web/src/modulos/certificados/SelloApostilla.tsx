import { useId, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

/**
 * Sello «APOSTILLADO» (pedido de Carlos): cae como un sello de tinta sobre el certificado. `estado` = «pendiente» (va al
 * MIREX: sello punteado y tenue) o «listo» (ya apostillado). `tam` en px; `animar` repite la caída al montarse.
 * La tinta (text-tinta) y la caída (animate-sellar) están en estilos/tokens-certificados.css.
 */
export function SelloApostilla({ estado = 'listo', tam = 92, fecha, animar = true, className = '' }:
  { estado?: 'pendiente' | 'listo'; tam?: number; fecha?: string; animar?: boolean; className?: string }) {
  const id = `ap-arco${useId().replace(/:/g, '')}`, listo = estado === 'listo';
  const caja = { width: tam, height: tam } as CSSProperties;
  return (
    <span className={cn('inline-grid flex-none -rotate-14 place-items-center text-tinta dark:text-tinta-oscuro', !listo && 'opacity-55',
      animar && (listo ? 'animable:animate-sellar' : 'animable:animate-sellar-suave'), className)} style={caja}
      role="img" aria-label={listo ? 'Apostillado por el MIREX' : 'Pendiente de apostillar en el MIREX'}>
      <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full overflow-visible" fill="currentColor" fontFamily="system-ui, sans-serif">
        <defs><path id={id} d="M50 50 m-37 0 a37 37 0 1 1 74 0 a37 37 0 1 1 -74 0" /></defs>
        <circle cx="50" cy="50" r="47" fillOpacity="0.06" stroke="currentColor" strokeWidth="3" strokeDasharray={listo ? undefined : '5 4'} />
        <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <text fontSize="7.2" fontWeight="800" letterSpacing="0.43"><textPath href={`#${id}`} startOffset="0">REPÚBLICA DOMINICANA · MIREX · REPÚBLICA DOMINICANA · MIREX ·</textPath></text>
        <text x="50" y="47" fontSize="10.5" fontWeight="900" letterSpacing="0.42" textAnchor="middle">{listo ? 'APOSTILLADO' : 'APOSTILLAR'}</text>
        <text x="50" y="59" fontSize="6.6" fontWeight="700" letterSpacing="0.33" textAnchor="middle">{listo ? (fecha ? `★ ${fecha} ★` : '★ ★ ★') : 'PENDIENTE'}</text>
      </svg>
    </span>
  );
}

const LINEA = 'block h-1.5 rounded-full bg-border';

/** Miniatura del certificado con el sello encima (vista previa del modal, del detalle y de la plantilla de correo). */
export function HojaSellada({ estado, numero, fecha, destino }: { estado: 'pendiente' | 'listo' | null; numero?: string; fecha?: string; destino?: string | null }) {
  return (
    <div className="relative flex aspect-carta w-38 flex-none flex-col gap-2 overflow-hidden rounded-md border border-border bg-papel p-4 shadow-md dark:bg-card" aria-hidden={estado ? undefined : true}>
      <i className={cn(LINEA, 'mb-1 h-2 w-1/2 bg-primary')} /><i className={LINEA} /><i className={cn(LINEA, 'w-5/6')} /><i className={cn(LINEA, 'w-2/3')} />
      <i className="mt-auto block h-px w-1/2 bg-muted-foreground/50" />
      {numero && <small className="text-xs font-bold text-muted-foreground tabular-nums">{numero}</small>}
      {destino && <small className="absolute top-2 right-2 text-xs font-extrabold text-tinta dark:text-tinta-oscuro">✈ {destino}</small>}
      {estado && <SelloApostilla key={estado} estado={estado} fecha={fecha} tam={78} className="absolute right-1 bottom-6" />}
    </div>
  );
}

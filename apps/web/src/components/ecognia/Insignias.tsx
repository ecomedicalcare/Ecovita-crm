import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from '@/kit/Icono';
import { APAGADO, FOCO, PUNTO, SUAVE, TEXTO, type Tono } from './tonos';

/**
 * Insignias del kit (criterios de homogeneidad §4): una sola pieza por papel.
 * - `Insignia` (ui-3 D2, Carlos 11-dic-2026): pastilla de estado, origen o etiqueta. Fondo del tono al 10 % y letra del
 *   tono; el punto solo si el estado es en vivo (`punto`).
 * - `Conteo`: número pequeño (no confundir con `Contador` del kit, el número animado) (pestaña, filtro, campana).
 * - `CajaIcono`: el ícono dentro de su caja (indicadores, avisos, encabezados de sección).
 * - `BotonMas`: «+N», lo que no cabe; abre el resto.
 */

/** Color propio (estado de la cita, médico, serie) en lugar de un tono: pinta el punto y un tinte suave. */
const conColor = (color?: string): CSSProperties | undefined =>
  color ? ({ ['--k' as string]: color } as CSSProperties) : undefined;

export function Insignia({
  tono = 'neutro',
  color,
  punto = false,
  icono,
  className,
  title,
  children,
}: {
  tono?: Tono;
  color?: string;
  punto?: boolean;
  icono?: string;
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      style={conColor(color)}
      className={cn(
        'inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        color ? 'border-k/30 bg-k/10 text-foreground' : cn(SUAVE[tono], TEXTO[tono]),
        className,
      )}
    >
      {icono ? (
        <Icono n={icono} className="size-3.5 flex-none" />
      ) : (
        punto && <i aria-hidden className={cn('size-1.5 flex-none rounded-full', color ? 'bg-k' : PUNTO[tono])} />
      )}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Etiqueta reducida a su ícono sobre su color (donde el nombre no cabe). El nombre se lee al pasar y con el lector. */
export function PuntoIcono({ icono, color, etiqueta }: { icono: string; color: string; etiqueta: string }) {
  return (
    <span
      role="img"
      aria-label={etiqueta}
      title={etiqueta}
      style={conColor(color)}
      className="grid size-5 flex-none place-items-center rounded-full bg-k-relleno text-white [&_svg]:size-3"
    >
      <Icono n={icono} />
    </span>
  );
}

export function Conteo({
  tono = 'neutro',
  className,
  children,
}: {
  /** `neutro` gris; `peligro` rojo lleno (algo que atender); `acento` relleno de la paleta (lo elegido). */
  tono?: 'neutro' | 'peligro' | 'acento';
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-grid h-5 min-w-5 flex-none place-items-center rounded-full px-1.5 text-2xs font-semibold tabular-nums',
        tono === 'neutro' && 'bg-muted text-foreground inset-ring-1 inset-ring-border',
        tono === 'peligro' && 'bg-destructive text-destructive-foreground',
        tono === 'acento' && 'bg-primary text-primary-foreground',
        className,
      )}
    >
      {children}
    </span>
  );
}

const CAJA = {
  sm: 'size-7 rounded-md [&_svg]:size-3.5',
  md: 'size-8 rounded-lg [&_svg]:size-4',
  lg: 'size-10 rounded-lg [&_svg]:size-5',
} as const;

export function CajaIcono({
  icono,
  tamano = 'md',
  tono = 'neutro',
  className,
}: {
  icono: string;
  tamano?: keyof typeof CAJA;
  tono?: Tono;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid flex-none place-items-center border',
        CAJA[tamano],
        SUAVE[tono],
        tono === 'neutro' ? 'border-transparent text-muted-foreground' : TEXTO[tono],
        className,
      )}
    >
      <Icono n={icono} />
    </span>
  );
}

export function BotonMas({
  n,
  que = 'más',
  className,
  ...resto
}: { n: number; que?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={`Ver ${n} ${que}`}
      className={cn(
        'inline-flex h-6 flex-none cursor-pointer items-center justify-center rounded-full border border-dashed border-border bg-card px-2 text-2xs font-semibold text-foreground tabular-nums transition-colors hover:bg-muted',
        FOCO,
        APAGADO,
        className,
      )}
      {...resto}
    >
      +{n}
    </button>
  );
}

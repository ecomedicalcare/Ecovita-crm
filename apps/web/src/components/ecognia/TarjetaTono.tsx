import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { FOCO } from './tonos';

/**
 * Tarjeta con franja de color (criterios de homogeneidad §4): la cita y todo lo que lleva el color de su estado, del
 * médico o de la serie. Una sola pieza con cuatro densidades:
 * - `chip`: una línea, para el mes o una lista apretada;
 * - `fila`: una fila de lista;
 * - `tarjeta`: tarjeta con título, meta y contenido;
 * - `bloque`: el bloque del calendario (Día, Semana y Médicos), con un tinte suave y opaco del color.
 * La franja y el tinte salen del color; la letra queda neutra (R7, criterios §2.5).
 * Si se puede tocar, se levanta al pasar el mouse con la sombra y el borde del color (Carlos, 2-dic-2026), como las
 * citas del CRM. Solo con mouse (hover) y si el movimiento no está apagado (animable).
 */
type Densidad = 'chip' | 'fila' | 'tarjeta' | 'bloque';

const DENSIDAD: Record<Densidad, string> = {
  chip: 'gap-1.5 rounded-md border-l-3 px-2 py-0.5 text-xs',
  fila: 'flex-wrap gap-x-3 gap-y-1 rounded-lg border border-l-4 px-3 py-2 text-sm',
  tarjeta: 'flex-col items-stretch gap-1.5 rounded-2xl border border-l-4 p-3 text-sm shadow-xs',
  bloque: 'flex-col items-stretch gap-px rounded-md border-l-3 bg-k-suave px-1.5 py-1 text-xs shadow-cita',
};

const LEVANTA: Record<Densidad, string> = {
  chip: 'animable:hover:-translate-y-px hover:bg-k/18 hover:shadow-md',
  fila: 'animable:hover:-translate-y-0.5 hover:border-k/40 hover:shadow-card-hover animable:active:scale-99',
  tarjeta: 'animable:hover:-translate-y-0.5 hover:border-k/40 hover:shadow-card-hover animable:active:scale-99',
  bloque: 'animable:hover:-translate-y-0.5 hover:z-4 hover:shadow-cita-alzada',
};

/**
 * La receta de la tarjeta (franja, medidas y efecto al pasar el mouse) para piezas que arman su propio contenido, como
 * las citas de la Agenda: así todas miden igual. Necesita el color en --k.
 */
export function claseTono(densidad: Densidad, interactiva = false) {
  return cn(
    'flex min-w-0 items-center border-border border-l-k-legible text-left text-foreground',
    densidad !== 'bloque' && densidad !== 'chip' && 'bg-card',
    densidad === 'chip' && 'bg-muted',
    DENSIDAD[densidad],
    interactiva && cn('cursor-pointer transition duration-200 ease-rebote', LEVANTA[densidad], FOCO),
  );
}

export function TarjetaTono({
  color,
  densidad = 'fila',
  titulo,
  meta,
  extra,
  onClick,
  className,
  children,
  ...resto
}: {
  color: string;
  densidad?: Densidad;
  titulo: ReactNode;
  meta?: ReactNode;
  extra?: ReactNode;
  onClick?: () => void;
  children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, 'title' | 'onClick'>) {
  const Elem = onClick ? 'button' : 'div';
  return (
    <Elem
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      style={{ ['--k' as string]: color } as CSSProperties}
      className={cn(claseTono(densidad, !!onClick), className)}
      {...resto}
    >
      <span className={cn('flex min-w-0 items-baseline gap-2', densidad !== 'tarjeta' && 'flex-1')}>
        <b
          className={cn(
            'min-w-0 font-semibold',
            densidad === 'chip' ? 'truncate' : 'break-words',
            densidad === 'tarjeta' && 'text-base',
          )}
        >
          {titulo}
        </b>
        {meta && densidad !== 'tarjeta' && <span className="flex-none text-muted-foreground tabular-nums">{meta}</span>}
      </span>
      {meta && densidad === 'tarjeta' && <span className="text-xs text-muted-foreground tabular-nums">{meta}</span>}
      {children && <div className="min-w-0 text-muted-foreground">{children}</div>}
      {extra && <div className="flex flex-none items-center gap-1.5">{extra}</div>}
    </Elem>
  );
}

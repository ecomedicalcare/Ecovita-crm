import {
  useId,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';
import { Icono } from '@/kit/Icono';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Conteo } from './Insignias';
import { APAGADO, FOCO } from './tonos';

/**
 * Piezas para elegir (criterios de homogeneidad §4). «Seleccionado» tiene una sola receta en todo el CRM:
 * borde del acento y fondo gris (`border-primary bg-muted`), con la letra neutra.
 * - `Chip`: filtro o leyenda que se enciende, o ficha de un filtro aplicado que se quita.
 * - `Opcion` dentro de `GrupoOpciones`: opción elegible en rejilla (horarios, métodos de pago, columnas).
 * - `Casilla`: el Checkbox de shadcn con su etiqueta.
 */
export const ELEGIDO = 'border-primary bg-muted text-foreground';

export function Chip({
  seleccionado,
  contador,
  color,
  icono,
  onQuitar,
  amplio,
  className,
  children,
  ...resto
}: {
  seleccionado?: boolean;
  /** Número a la derecha. `null` = aún no llegó: guarda su lugar para que la fila no salte (auditoría SKE-002). */
  contador?: number | null;
  /** Punto de color (leyenda de estados, médicos). */
  color?: string;
  icono?: string;
  /** Si se da, el chip es una ficha de filtro aplicado con su botón para quitarla. */
  onQuitar?: () => void;
  /** Texto largo (una línea de plantilla): pasa a varias líneas en vez de cortarse. */
  amplio?: boolean;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const forma =
    'inline-flex h-8 max-w-full min-w-0 flex-none items-center gap-1.5 rounded-full border text-xs font-medium transition-colors';
  const punto = color && (
    <i
      aria-hidden
      style={{ ['--k' as string]: color } as CSSProperties}
      className="size-2 flex-none rounded-full bg-k"
    />
  );
  if (onQuitar)
    return (
      <span className={cn(forma, 'border-border bg-muted pr-1 pl-3 text-foreground pointer-coarse:h-12', className)}>
        {punto}
        <span className="truncate">{children}</span>
        <button
          type="button"
          aria-label={`Quitar filtro: ${typeof children === 'string' ? children : ''}`.trim()}
          onClick={onQuitar}
          className={cn(
            'grid size-6 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground pointer-coarse:size-11 [&_svg]:size-3.5',
            FOCO,
          )}
        >
          <Icono n="x" />
        </button>
      </span>
    );
  return (
    <button
      type="button"
      aria-pressed={seleccionado ?? undefined}
      className={cn(
        forma,
        'cursor-pointer px-3 [&>svg]:size-3.5',
        seleccionado ? ELEGIDO : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
        // en táctil, 48 px como los demás botones (Carlos, 25-dic-2026: los chips quedaban chicos para el dedo)
        amplio ? 'h-auto min-h-8 py-1 text-left pointer-coarse:min-h-12' : 'pointer-coarse:h-12',
        FOCO,
        APAGADO,
        className,
      )}
      {...resto}
    >
      {punto}
      {icono && <Icono n={icono} />}
      <span className={amplio ? 'min-w-0 break-words' : 'truncate'}>{children}</span>
      {contador != null && <Conteo>{contador}</Conteo>}
      {contador === null && (
        <span aria-hidden className="contents">
          <Conteo className="text-transparent animable:animate-pulse">00</Conteo>
        </span>
      )}
    </button>
  );
}

const COLUMNAS = { 2: 'grid-cols-2', 3: 'grid-cols-2 sm:grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' };

/** Flechas, Inicio y Fin mueven el foco entre las opciones de una sola elección; Espacio o Enter elige (así, moverse no
 * dispara una acción que pregunte o cambie el formulario). */
function moverFoco(e: KeyboardEvent<HTMLDivElement>) {
  const l = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled)')];
  const i = l.indexOf(document.activeElement as HTMLElement);
  const a = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: l.length - 1 }[
    e.key
  ];
  if (i < 0 || a === undefined) return;
  e.preventDefault();
  l[(a + l.length) % l.length]?.focus();
}

export function GrupoOpciones({
  etiqueta,
  multiple,
  columnas = 3,
  className,
  children,
}: {
  etiqueta: string;
  /** Varias a la vez (casillas) en lugar de una sola (radio). */
  multiple?: boolean;
  columnas?: keyof typeof COLUMNAS;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={multiple ? 'group' : 'radiogroup'}
      aria-label={etiqueta}
      onKeyDown={multiple ? undefined : moverFoco}
      className={cn('grid gap-2', COLUMNAS[columnas], className)}
    >
      {children}
    </div>
  );
}

export function Opcion({
  seleccionado,
  multiple,
  icono,
  detalle,
  fin,
  className,
  children,
  ...resto
}: {
  seleccionado: boolean;
  multiple?: boolean;
  icono?: string;
  detalle?: ReactNode;
  /** res-5 (V5): una cifra a la derecha (el precio), en negrita y tabular, para comparar de un vistazo. */
  fin?: ReactNode;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      role={multiple ? 'checkbox' : 'radio'}
      aria-checked={seleccionado}
      className={cn(
        'flex min-h-10 min-w-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors pointer-coarse:min-h-12 [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-muted-foreground',
        seleccionado
          ? cn(ELEGIDO, 'font-semibold inset-ring-1 inset-ring-primary')
          : 'border-border bg-card text-foreground hover:bg-muted',
        FOCO,
        APAGADO,
        className,
      )}
      {...resto}
    >
      {icono && <Icono n={icono} />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="break-words">{children}</span>
        {detalle && <span className="text-xs font-normal text-muted-foreground tabular-nums">{detalle}</span>}
      </span>
      {fin && <span className="flex-none self-center font-bold whitespace-nowrap tabular-nums">{fin}</span>}
      {seleccionado && (
        <span
          aria-hidden
          className="grid size-4 flex-none place-items-center rounded-full bg-primary text-primary-foreground [&_svg]:size-3"
        >
          <Icono n="check" />
        </span>
      )}
    </button>
  );
}

export function Casilla({
  etiqueta,
  ayuda,
  className,
  id,
  amplia,
  ...resto
}: {
  etiqueta: ReactNode;
  ayuda?: ReactNode;
  /** Toda la fila marca, no solo el texto (listas en táctil). */ amplia?: boolean;
} & ComponentProps<typeof Checkbox>) {
  const auto = useId();
  const i = id ?? auto;
  return (
    <div className={cn('flex items-start gap-2.5', amplia && 'relative', className)}>
      <Checkbox
        id={i}
        className={cn('mt-0.5', amplia && 'relative z-10')}
        aria-describedby={ayuda ? `${i}-ayuda` : undefined}
        {...resto}
      />
      <div className="grid gap-0.5">
        <Label htmlFor={i} className={cn('text-sm font-medium', amplia && 'after:absolute after:inset-0')}>
          {etiqueta}
        </Label>
        {ayuda && (
          <p id={`${i}-ayuda`} className="text-xs text-muted-foreground">
            {ayuda}
          </p>
        )}
      </div>
    </div>
  );
}

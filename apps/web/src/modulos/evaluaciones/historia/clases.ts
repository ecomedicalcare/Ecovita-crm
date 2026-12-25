import { cn } from '@/lib/utils';

/** Clases del panel «Historia de evaluaciones» (Parte B, M1, 25-dic-2026). `--k` = color del estado de esa evaluación. */

/** Franja del tiempo real entre evaluaciones: un punto por evaluación sobre su eje. */
export const MAPA = 'relative h-10 pointer-coarse:h-16';
export const MAPA_EJE = 'absolute inset-x-0 top-3.5 h-0.5 pointer-coarse:top-6 rounded-full bg-border';
export const mapaPunto = (elegida: boolean, anulada: boolean) =>
  cn(
    // El botón mide 24 px con mouse y 48 con el dedo; el punto visible va dentro
    'absolute top-1 grid size-6 pointer-coarse:top-0 pointer-coarse:size-12 -translate-x-1/2 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
    'before:size-3.5 before:rounded-full before:border-2 before:border-card before:bg-k before:shadow-xs animable:before:transition-transform animable:hover:before:scale-125',
    elegida && 'z-1 before:scale-125 before:ring-3 before:ring-k/30',
    anulada && 'opacity-40',
  );
export const MAPA_FECHA = 'absolute bottom-0 text-2xs text-muted-foreground';

/** Título pequeño de un grupo dentro del panel. */
export const DATO_T = 'text-xs font-semibold text-muted-foreground';
export const LISTA = 'm-0 grid list-none grid-cols-1 gap-2 p-0';
export const FILA_SUAVE = 'flex min-w-0 items-center gap-2 rounded-md bg-muted p-2 text-sm [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-muted-foreground';

/** Línea de tiempo por año. */
export const ANIO = 'm-0 mb-2 text-sm font-semibold text-muted-foreground tabular-nums';
export const LINEA = 'relative m-0 grid list-none grid-cols-1 gap-2 p-0 pl-6 before:absolute before:inset-y-3 before:left-1.75 before:w-0.5 before:rounded-full before:bg-border';
export const NODO = 'relative cursor-pointer rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50';
export const punto = (estado: string) =>
  cn('absolute top-4 -left-6 size-4 rounded-full border-3 border-k', estado === 'finalizado' ? 'bg-k' : 'bg-card', estado === 'anulado' && 'border-dashed');
export const tarjeta = (elegida: boolean, anulada: boolean) =>
  cn('grid min-w-0 grid-cols-1 gap-2 rounded-lg border p-4 transition-colors', elegida ? 'border-primary bg-card' : 'border-border bg-muted/50 hover:bg-muted', anulada && 'opacity-70');
export const SEPARACION = 'flex items-center gap-1 text-xs text-muted-foreground [&_svg]:size-3';

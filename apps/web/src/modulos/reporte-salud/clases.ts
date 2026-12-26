/**
 * Clases repetidas del Reporte de salud (Parte B, M1, 26-dic-2026; R1–R14): reemplazan a reporte-salud.css. El color de
 * cada clasificación o nivel llega de shared y se pasa como `--k` (dato, no estilo del módulo).
 */
/** Cuadrícula de tarjetas que se reparten el ancho (gráficas, resumen, hábitos y prioritarios). */
export const REJILLA = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3';
/** Tarjeta pequeña con su título y su contenido apilado. */
export const CAJA = 'flex min-w-0 flex-col gap-2 p-4';
/** Título de una caja: ícono y texto en versalitas. */
export const CAJA_T = 'm-0 flex items-center gap-2 text-xs font-bold tracking-wide text-muted-foreground uppercase [&>svg]:size-4 [&>svg]:flex-none';
/** Texto de apoyo con su ícono. */
export const APOYO = 'm-0 flex items-start gap-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';
/** Texto de una caja sin datos. */
export const SIN_DATOS = 'm-0 grid min-h-24 place-items-center text-center text-sm text-muted-foreground';
/** Fila de una lista corta con su fondo suave (detalle de hábitos). */
export const FILA_SUAVE = 'flex min-w-0 items-center justify-between gap-2 rounded-md bg-muted px-2 py-1 text-sm [&>b]:tabular-nums [&>span]:min-w-0 [&>span]:wrap-break-word';
/** Botón de cifra que lleva a una sección (urgentes, en seguimiento, pendientes). */
export const ATAJO = 'flex min-h-12 w-full items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-left text-sm text-foreground transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>b]:text-lg [&>b]:tabular-nums [&>span]:text-muted-foreground [&>svg]:size-4 [&>svg]:flex-none';
/** Iniciales redondas con el color de la clasificación. */
export const INICIALES_K = 'grid size-8 flex-none place-items-center rounded-full bg-k/15 text-2xs font-extrabold text-foreground ring-2 ring-k';

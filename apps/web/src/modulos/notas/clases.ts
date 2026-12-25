/** Clases repetidas de Notas de evolución (Parte B, M1, 25-dic-2026; R1–R14). */
// Las mismas de Evaluación médica: una sola definición de cada una.
export { APOYO, INICIALES } from '../evaluaciones/clases';
export { LISTA } from '../evaluaciones/form/clases';

/** Fila suave de una lista corta (estudios, adendas). */
export const FILA_SUAVE = 'flex w-full min-w-0 items-center gap-2 rounded-md bg-muted p-2 text-left text-sm';
/** Fila que se elige (origen de la nota, un estudio que se abre). */
export const FILA_BOTON =
  'flex w-full min-w-0 cursor-pointer items-center gap-4 rounded-lg border border-border bg-card p-4 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50';
/** Título de un bloque dentro de una tarjeta. */
export const TITULO = 'm-0 flex min-w-0 items-center gap-2 text-base font-semibold text-foreground [&>svg]:size-5 [&>svg]:flex-none [&>svg]:text-muted-foreground';
/** Formulario y lectura: índice al lado en escritorio, arriba en celular y tablet. */
export const CON_INDICE = 'flex min-w-0 flex-col gap-6 xl:flex-row xl:items-start';
export const COLUMNA = 'flex min-w-0 flex-1 flex-col gap-6';
/** Cifra corta con su ícono (adendas, estudios) al lado del estado. */
export const MARCA_MINI = 'inline-flex h-6 flex-none items-center gap-1 rounded-md bg-muted px-2 text-xs font-semibold text-muted-foreground tabular-nums [&_svg]:size-3.5';

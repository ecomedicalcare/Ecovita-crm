/**
 * Clases de Tailwind de la Lista, sus filtros y la Sala de espera (plan CSS propio, fase C, ronda C-ag2c).
 * R7: el acento queda en rellenos, bordes e indicadores; el texto va en el color de lectura.
 */
import { cn } from '@/lib/utils';

/** Pastilla de estado de una cita (también en el detalle): su color en --k. */
export const ESTADO =
  'ag-estado inline-flex items-center gap-1 rounded-full bg-k/13 px-2 py-0.5 text-xs leading-tight font-bold whitespace-nowrap text-k-tinta before:size-1.75 before:rounded-full before:bg-k';

const ENFOQUE = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export const LISTA = {
  raiz: 'ag-lista flex flex-col gap-4 px-4 pt-3 pb-4 print:max-h-none print:overflow-visible',
  dia: (hoy: boolean) =>
    cn(
      '[&_h4]:mt-0 [&_h4]:mb-1.5 [&_h4]:text-sm [&_h4_small]:font-semibold [&_h4_small]:text-muted-foreground',
      hoy && '[&_h4]:underline [&_h4]:decoration-primary [&_h4]:decoration-2 [&_h4]:underline-offset-4',
    ),
  filas: 'm-0 flex list-none flex-col gap-2 p-0 [&>li]:animate-entra motion-reduce:[&>li]:animate-none',
  fila: `ag-fila grid w-full cursor-pointer grid-cols-fila items-center gap-3 rounded-2xl border border-l-4 border-border border-l-k bg-card px-2.75 py-2.25 text-left text-foreground shadow-xs transition duration-200 ease-rebote hover:-translate-y-0.5 hover:border-k/40 hover:shadow-mes-alzado active:scale-99 max-sm:grid-cols-fila-movil ${ENFOQUE}`,
  hora: 'text-sm font-bold whitespace-nowrap tabular-nums max-sm:text-xs',
  texto: 'flex min-w-0 flex-col [&_b]:truncate [&_small]:truncate [&_small]:text-xs [&_small]:text-muted-foreground',
  monto: 'flex flex-col items-end text-xs tabular-nums max-sm:hidden [&_small]:text-xs [&_small]:text-muted-foreground',
  pago: 'font-semibold',
};

export const FILTROS = {
  raiz: 'mb-1.5 flex flex-col gap-2.5 border-b border-dashed border-border pb-3',
  fila: 'flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-2',
  rapidos: 'inline-flex flex-wrap gap-1',
  chip: (on: boolean) =>
    cn(
      `inline-flex min-h-8.5 flex-none cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-bold text-muted-foreground transition hover:border-border hover:bg-muted hover:text-foreground [&_b]:text-foreground [&_b]:tabular-nums ${ENFOQUE}`,
      on && 'border-primary bg-muted text-foreground hover:border-primary',
    ),
  rango:
    'inline-flex min-w-0 items-center gap-1 rounded-xl border border-border bg-muted p-0.5 focus-within:border-primary max-xs:flex-1 max-xs:basis-full [&_.ck-input]:w-auto [&_.ck-input]:min-w-0 [&_.ck-input]:border-0 [&_.ck-input]:bg-transparent [&_.ck-input]:px-2 [&_.ck-input]:py-1.5 [&_.ck-input]:shadow-none max-xs:[&_.ck-input]:flex-1 [&>span]:font-bold [&>span]:text-muted-foreground',
  derecha: 'ml-auto inline-flex flex-wrap items-center gap-2 max-xs:ml-0 max-xs:w-full max-xs:justify-between',
  cuenta: 'ml-1 inline-grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary bg-degradado px-1 text-2xs font-extrabold text-primary-foreground',
  estados: 'flex min-w-0 flex-nowrap items-center gap-x-2.5 gap-y-2 overflow-x-auto pb-0.5 scroll-oculto',
  mas: 'grid grid-cols-filtros gap-x-3 gap-y-2.5 border-t border-dashed border-border pt-3 animate-in fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none [&_.ck-field]:m-0 [&_.ck-field]:min-w-0 [&_.ck-select]:w-full',
  fichas: 'flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-2',
  ficha: `inline-flex cursor-pointer items-center gap-1 rounded-full border-0 bg-muted px-2.5 py-1 text-xs font-bold text-foreground [&_svg]:size-3.5 ${ENFOQUE}`,
  limpiar: `inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent px-1 py-1 text-xs font-extrabold text-destructive-texto ${ENFOQUE}`,
};

export const SALA = {
  raiz: 'ag-sala grid min-h-105 grid-cols-4 max-lg:grid-cols-2 max-sm:grid-cols-1 print:max-h-none print:overflow-visible',
  col: 'flex min-w-0 flex-col gap-2 border-l border-border/80 p-3 first:border-l-0 max-lg:[&:nth-child(3)]:border-l-0 max-lg:[&:nth-child(n+3)]:border-t max-sm:border-t max-sm:border-l-0 max-sm:first:border-t-0',
  titulo: 'm-0 mb-1 flex items-center gap-1.5 text-xs tracking-wide text-muted-foreground uppercase',
  cuenta: 'ml-auto text-xs text-foreground',
  imprimir: 'ml-1 size-7',
  vacio: 'm-0 text-xs text-muted-foreground',
  tarjeta: 'flex flex-col gap-2 rounded-xl border border-l-3 border-border/80 border-l-k bg-card p-2.5 animate-entra-lenta motion-reduce:animate-none [&_.ck-btn]:self-start',
  boton: `flex cursor-pointer flex-col gap-0.5 border-0 bg-transparent p-0 text-left text-foreground [&_small]:text-xs [&_small]:text-muted-foreground ${ENFOQUE}`,
  turno: 'self-start rounded-md bg-k-relleno px-1.5 py-px text-xs font-extrabold text-primary-foreground tabular-nums',
  espera: 'inline-flex items-center gap-1',
};

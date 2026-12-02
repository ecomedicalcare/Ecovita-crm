/**
 * Clases de Tailwind de la rejilla (Día, Semana, Médicos) y de cada cita (plan CSS propio, fase C, ronda C-ag2a).
 * Las clases ag-rej__col, ag-rej__col-h, ag-rej__cuerpo, ag-bloque y ag-arr-fant se quedan como ganchos: las usan el
 * arrastre (arrastre.ts) y la leyenda (data-lg). Utilidades propias en estilos/tokens-agenda.css.
 */
import { cn } from '@/lib/utils';


export const REJ = {
  raiz: 'ag-rej rejilla flex flex-col',
  fila: `grid grid-cols-rejilla border-b border-border/80`,
  colH: (hoy?: boolean, off?: boolean, festivo?: boolean) =>
    cn(
      `ag-rej__col-h min-w-0 truncate border-l border-border/80 px-2.5 py-2 text-xs font-bold [&_small]:block [&_small]:truncate [&_small]:text-2xs [&_small]:leading-snug [&_small]:font-semibold [&_small]:text-muted-foreground`,
      hoy && 'shadow-hoy',
      off && 'text-muted-foreground',
      festivo && 'text-festivo [&_small]:text-festivo',
    ),
  tareas: (dia: boolean) =>
    cn(
      `grid grid-cols-rejilla border-b border-border/80 bg-primary/4 [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:gap-0.75 [&>div]:border-l [&>div]:border-border/80 [&>div]:px-1 [&>div]:py-1.25`,
      dia &&
        '[&_.ag-tchip]:max-w-80 [&_.ag-tchip]:py-1 [&_.ag-tchip]:pr-2 [&_.ag-tchip]:pl-1.25 [&_.ag-tchip]:text-xs [&>div]:flex-row [&>div]:flex-wrap [&>div]:items-center [&>div]:gap-1.5 [&>div]:px-2.5 [&>div]:py-2',
    ),
  gut: 'p-2 text-2xs text-muted-foreground',
  gutTareas:
    'flex flex-col items-center justify-center gap-0.5 px-1 py-1.25 text-center text-2xs font-bold text-muted-foreground [&_.crm-ico]:size-3.5',
  sinHora: `[&>div]:flex [&>div]:flex-col [&>div]:gap-0.75 [&>div]:border-l [&>div]:border-border/80 [&>div]:p-1`,
  cuerpo:
    'ag-rej__cuerpo grid grid-cols-rejilla max-h-rejilla overflow-auto scroll-fino print:max-h-none print:overflow-visible',
  horas:
    'relative [&>span]:absolute [&>span]:right-2 [&>span]:-translate-y-1/2 [&>span]:text-2xs [&>span]:text-muted-foreground [&>span]:tabular-nums [&>span]:whitespace-nowrap [&>span:first-child]:translate-y-0',
  pista:
    'pointer-events-none absolute right-1 z-3 -translate-y-1/2 rounded-full bg-primary bg-degradado px-1.5 py-px text-2xs font-extrabold whitespace-nowrap text-primary-foreground tabular-nums transition-all duration-150 ease-suave',
  col: (o: { off?: boolean; festivo?: boolean; hoy?: boolean; creable?: boolean }) =>
    cn(
      `ag-rej__col relative min-w-0 border-l border-border/80`,
      o.off && 'bg-rayado-off',
      o.festivo && 'bg-rayado-festivo',
      o.hoy && !o.off && !o.festivo && 'bg-primary/3',
      o.creable && 'cursor-copy',
    ),
  linea: `absolute inset-x-0 h-px bg-border/80`,
  /* «+N»: las citas que no caben en los carriles de la columna; abre la ventana del día */
  mas: 'ag-bloque absolute z-2 flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-primary/50 bg-card/90 px-1 text-2xs font-bold text-foreground tabular-nums shadow-xs transition hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
  fuera: 'pointer-events-none absolute inset-x-0 bg-fuera',
  pausa: 'pointer-events-none absolute inset-x-0 bg-rayado-pausa',
  ahora:
    'absolute inset-x-0 z-3 h-0.5 bg-destructive before:absolute before:-top-0.75 before:-left-1 before:size-2 before:rounded-full before:bg-destructive',
  sitio: (compacto: boolean) =>
    cn(
      'pointer-events-none absolute inset-x-0.75 z-1 flex items-start rounded-lg bg-primary/9 px-2 py-0.75 text-2xs font-bold text-foreground not-italic tabular-nums inset-ring-1 inset-ring-primary/40 transition-all duration-150 ease-suave animate-in fade-in-0 motion-reduce:animate-none',
      compacto && 'left-auto z-6 h-auto! rounded-full bg-card py-0.5 whitespace-nowrap shadow-md',
    ),
  fant: (bloq?: boolean) =>
    cn(
      'ag-arr-fant pointer-events-none absolute inset-x-0.75 z-3 truncate rounded-lg border-2 border-dashed border-primary bg-rayado-fant px-1.75 py-0.75 text-2xs font-extrabold text-foreground not-italic tabular-nums transition-all duration-100 motion-reduce:transition-none',
      bloq && 'border-destructive bg-rayado-bloq text-destructive-texto',
    ),
};

/** Encabezados que arma columnas.ts: el día (enlace a su vista Día) y el médico con su impresora. */
export const COL_TITULO = {
  dia: 'cursor-pointer border-0 bg-transparent p-0 text-inherit [&_b]:text-base',
  medico: 'flex min-w-0 items-center gap-1.5 [&>span]:min-w-0 [&>span]:truncate',
  imprimir:
    'grid size-6.5 flex-none cursor-pointer place-items-center rounded-lg border border-border bg-card p-0 text-muted-foreground transition duration-200 ease-rebote hover:-translate-y-px hover:border-primary/45 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-92 [&_svg]:size-3.75',
};

/** Vista Mes (ronda C-ag2b). ag-mes__dia y ag-chip quedan como ganchos del arrastre (arrastreMes.ts) y la leyenda. */
export const MES = {
  raiz: 'grid grid-cols-7',
  semana:
    'border-b border-border/80 px-2.5 py-2 text-xs font-extrabold tracking-wider text-muted-foreground uppercase',
  dia: (o: { fuera: boolean; domingo: boolean; festivo: boolean; nolab: boolean }) =>
    cn(
      'ag-mes__dia flex min-h-29.5 min-w-0 flex-col gap-1 border-r border-b border-border/80 px-1.5 pt-1.5 pb-2 transition-colors max-sm:min-h-16 max-sm:p-1 [&:nth-child(7n)]:border-r-0 [&.is-destino]:rounded-lg [&.is-destino]:bg-primary/12 [&.is-destino]:inset-ring-2 [&.is-destino]:inset-ring-primary',
      o.nolab ? 'bg-rayado-off' : o.festivo ? 'bg-festivo/7' : o.domingo ? 'bg-fuera' : o.fuera && 'bg-muted/60',
    ),
  numero: (hoy: boolean, fuera: boolean) =>
    cn(
      'flex cursor-pointer items-center justify-between rounded-lg border-0 bg-transparent px-1 py-0.5 text-foreground hover:bg-primary/6 [&_b]:text-sm',
      hoy && '[&_b]:inline-grid [&_b]:size-6.5 [&_b]:place-items-center [&_b]:rounded-full [&_b]:bg-primary [&_b]:bg-degradado [&_b]:text-primary-foreground',
      fuera && '[&_b]:opacity-45',
    ),
  cuantas: 'text-2xs text-muted-foreground',
  festivo: 'truncate text-2xs text-aviso',
  tareas:
    'ag-mes__tareas flex min-w-0 flex-col gap-0.5 empty:hidden max-md:flex-row max-md:flex-wrap max-md:gap-0.75 print:hidden',
  citas: 'flex min-w-0 flex-col gap-0.75',
  chip: (movible: boolean) =>
    cn(
      'ag-chip flex min-w-0 cursor-pointer items-center gap-1 rounded-md border-0 border-l-3 border-k bg-k/10 px-1.5 py-0.5 text-left text-xs leading-normal text-foreground transition duration-200 ease-rebote hover:-translate-y-px hover:bg-k/18 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-sm:px-1 max-sm:text-2xs [&_.ag-origen]:ml-0.5 [&_.ag-origen]:px-0.5 [&.ag-arr-hueco]:opacity-35 [&.ag-arr-hueco]:outline-1 [&.ag-arr-hueco]:outline-offset-1 [&.ag-arr-hueco]:outline-k [&.ag-arr-hueco]:outline-dashed',
      movible && 'cursor-grab touch-pan-y select-none',
    ),
  chipHora: 'shrink-0 font-bold text-k-tinta tabular-nums max-sm:hidden',
  chipNombre: 'min-w-0 truncate',
  mas: 'cursor-pointer self-start border-0 bg-transparent px-1 py-0.5 text-2xs font-bold text-muted-foreground hover:text-foreground',
};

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

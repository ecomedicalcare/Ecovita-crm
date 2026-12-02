/**
 * Clases de Tailwind del recibo de cierre de caja (plan CSS propio, fase C, ronda C-ag4a). Utilidades propias en
 * estilos/tokens-agenda-cierre.css. R7: el acento queda en rellenos, barras e indicadores; el texto va en el color de lectura.
 */
import { cn } from '@/lib/utils';

const ENFOQUE = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export const CZ = {
  raiz: (cargando: boolean) =>
    cn(
      'grid min-w-0 max-w-full cierre-grid items-start gap-5 transition-opacity',
      cargando && '[&_.cz-dato]:opacity-55',
    ),
  control: 'flex min-w-0 max-w-full flex-col gap-3.5',
  periodo: '[&_[role=tab]]:shrink-0 [&_[role=tab]]:grow [&_[role=tab]]:basis-auto [&_[role=tab]]:justify-center [&_[role=tab]]:text-center [&_[role=tab]>*]:justify-center',
  rango: 'grid grid-cols-2 gap-2.5',
  nav: 'flex items-center gap-2',
  etiqueta: 'flex min-w-0 flex-1 items-center justify-center gap-2.5 [&_b]:text-center [&_b]:text-base [&_b]:font-extrabold animable:[&_b]:animate-etiqueta',
  hoy: 'cursor-pointer rounded-full border-0 bg-primary/12 px-2.5 py-0.75 text-xs font-bold text-foreground disabled:cursor-default disabled:opacity-45',
  imprimir: (cargando: boolean) => cn('relative isolate overflow-hidden', cargando && 'cargando-franja motion-reduce:before:animate-none'),
};

export const KPIS = {
  raiz: 'cz-dato grid grid-cols-kpis gap-2.5 [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:gap-0.5 [&>div]:rounded-xl [&>div]:bg-foreground/4 [&>div]:px-3 [&>div]:py-2.75 [&_span]:text-xs [&_span]:font-bold [&_span]:tracking-wide [&_span]:text-muted-foreground [&_span]:uppercase [&>div>b]:overflow-hidden [&>div>b]:text-lg [&>div>b]:font-extrabold [&>div>b]:wrap-anywhere [&>div>b]:tabular-nums',
  total: 'col-span-full bg-transparent! bg-linear-150 from-primary/16 to-primary/4 [&>b]:text-2xl! [&>b]:text-foreground [&_em]:text-xs [&_em]:text-muted-foreground [&_em]:not-italic [&_small]:inline-flex [&_small]:items-center [&_small]:gap-1 [&_small]:text-xs [&_small]:font-bold',
  sube: 'text-ok',
  baja: 'text-destructive-texto',
  porCobrar: 'block! text-aviso [&_.crm-ico]:mr-1 [&_.crm-ico]:align-text-bottom',
};

/** Barra por método (o por médico) con su leyenda, y los bancos (o estudios) de cada uno. */
export const MET = {
  raiz: 'cz-dato flex min-w-0 max-w-full flex-col gap-2',
  produccion: 'mt-1.5 [&_button:disabled]:cursor-default [&_button:disabled]:opacity-100 [&_b]:whitespace-nowrap',
  produccionTitulo: 'm-0 mb-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5 text-sm font-bold [&_small]:text-xs [&_small]:font-medium [&_small]:text-muted-foreground',
  barra: 'flex h-2.75 gap-0.5 overflow-hidden rounded-full bg-foreground/7 [&>i]:flex-1 [&>i]:basis-0 [&>i]:bg-c animable:[&>i]:animate-crece [&>i.is-vacio]:bg-transparent',
  leyenda: `m-0 grid min-w-0 max-w-full list-none gap-1 p-0 [&>li>button]:grid [&>li>button]:w-full [&>li>button]:grid-cols-metodo [&>li>button]:cursor-pointer [&>li>button]:items-center [&>li>button]:gap-2.25 [&>li>button]:rounded-md [&>li>button]:border [&>li>button]:border-transparent [&>li>button]:bg-transparent [&>li>button]:px-2.25 [&>li>button]:py-1.75 [&>li>button]:text-left [&>li>button]:text-sm [&>li>button]:text-foreground [&>li>button]:transition [&>li>button]:duration-200 [&>li>button]:ease-rebote [&>li>button:hover]:bg-c/10 [&>li>button:active]:scale-98 [&>li>button[aria-pressed=true]]:border-c/50 [&>li>button[aria-pressed=true]]:bg-c/14 [&>li>button>i]:size-2.5 [&>li>button>i]:rounded-xs [&>li>button>i]:bg-c [&>li>button_em]:text-right [&>li>button_em]:text-xs [&>li>button_em]:text-muted-foreground [&>li>button_em]:not-italic max-sm:[&>li>button_em]:hidden`,
  partes: 'm-0 mb-1 ml-7 grid list-none gap-1 p-0 [&_li]:relative [&_li]:isolate [&_li]:flex [&_li]:justify-between [&_li]:gap-2 [&_li]:overflow-hidden [&_li]:rounded-md [&_li]:px-1.5 [&_li]:py-0.5 [&_li]:text-xs [&_li]:text-muted-foreground [&_li>span]:inline-flex [&_li>span]:items-center [&_li>span]:gap-1 [&_li>i]:absolute [&_li>i]:inset-y-0 [&_li>i]:left-0 [&_li>i]:-z-1 [&_li>i]:w-parte [&_li>i]:bg-primary/8',
  vacio: 'flex items-center gap-1.5 p-2.5 text-sm text-muted-foreground',
};

/** Lo cobrado por día (o por mes): una barra por día; tocarla abre ese día. */
export const SERIE = {
  raiz: (denso: boolean) =>
    cn('cz-dato flex h-34 items-end gap-0.75 overflow-x-auto px-1 pt-1.5 scroll-oculto', denso && '[&>button]:basis-3.5 [&_span]:text-micro'),
  dia: (cero: boolean) =>
    cn(
      `group/dia flex h-full flex-1 shrink-0 basis-5.5 cursor-pointer flex-col items-center justify-end gap-1 border-0 bg-transparent p-0 focus-visible:rounded-md ${ENFOQUE} [&>span]:text-2xs [&>span]:whitespace-nowrap [&>span]:text-muted-foreground [&>i]:h-parte [&>i]:min-h-0.75 [&>i]:w-full [&>i]:max-w-9 [&>i]:rounded-t-sm [&>i]:rounded-b-xs [&>i]:transition animable:[&>i]:animate-sube hover:[&>i]:scale-y-104 hover:[&>i]:brightness-115`,
      cero ? '[&>i]:bg-foreground/10' : '[&>i]:barra-dia',
    ),
};

/** Desplegables «Filtros y formato» y «Cierre automático». */
export const MAS = {
  raiz: 'rounded-xl border border-dashed border-border px-3 py-2.25 open:[&>:not(summary)]:animate-etiqueta',
  titulo: 'flex cursor-pointer list-none items-center gap-2 text-sm font-bold flecha-desplegable [&::-webkit-details-marker]:hidden',
  campos: 'grid grid-cols-2 items-center gap-x-3.5 gap-y-2.5 pt-3 pb-1 max-sm:grid-cols-1',
  estado: (on: boolean) => cn('text-xs font-semibold', on ? 'text-ok' : 'text-muted-foreground'),
  formato: `col-span-full inline-flex max-w-full flex-wrap gap-1 justify-self-start rounded-xl border border-border bg-muted p-0.75 [&_button]:inline-flex [&_button]:cursor-pointer [&_button]:items-center [&_button]:gap-1 [&_button]:rounded-sm [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-2.75 [&_button]:py-1.5 [&_button]:text-xs [&_button]:font-bold [&_button]:whitespace-nowrap [&_button]:text-muted-foreground [&_button]:transition-colors [&_button_svg]:size-3 [&_button[aria-checked=true]]:bg-card [&_button[aria-checked=true]]:text-foreground [&_button[aria-checked=true]]:shadow-sm`,
};

/** Elegir qué cobros salen en el recibo. */
export const SEL = {
  raiz: 'flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-muted p-2.25',
  cabeza: 'flex flex-wrap items-center justify-between gap-2 px-0.5 text-sm',
  cuenta: 'inline-flex items-center gap-1.5 text-xs text-muted-foreground [&_b]:text-foreground [&_b]:tabular-nums',
  acciones: 'inline-flex gap-0.75 rounded-md border border-border bg-card p-0.75 [&_button]:cursor-pointer [&_button]:rounded-sm [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-2.5 [&_button]:py-1 [&_button]:text-xs [&_button]:font-bold [&_button]:text-foreground [&_button:hover]:bg-primary/12',
  lista: 'm-0 grid max-h-66 list-none gap-1 overflow-auto overscroll-contain p-0 pr-0.5 scroll-oculto mascara-bordes [&>li]:animate-fila motion-reduce:[&>li]:animate-none',
  item: (dentro: boolean) =>
    cn(
      'group/cobro [&_label]:grid [&_label]:cursor-pointer [&_label]:grid-cols-cobro [&_label]:items-center [&_label]:gap-2.25 [&_label]:rounded-md [&_label]:border [&_label]:border-border [&_label]:bg-card [&_label]:px-2.5 [&_label]:py-1.75 [&_label]:transition [&_label:has(input:checked)]:border-primary/35 [&_label:hover]:-translate-y-px [&_label:hover]:border-primary/55 [&_input]:m-0 [&_input]:size-4.25 [&_input]:cursor-pointer [&_input]:accent-primary',
      !dentro && '[&_label]:border-dashed [&_label]:opacity-50 [&_.cz-r_b]:line-through',
    ),
  texto: 'flex min-w-0 flex-1 flex-col [&_small]:flex [&_small]:items-center [&_small]:gap-1 [&_small]:truncate [&_small]:text-xs [&_small]:text-muted-foreground [&_small_svg]:size-3.5 [&_small_svg]:flex-none',
  nombre: 'truncate text-sm font-bold',
  monto: 'cz-r flex flex-col items-end [&_b]:text-xs [&_b]:whitespace-nowrap [&_b]:tabular-nums [&_time]:text-xs [&_time]:whitespace-nowrap [&_time]:text-muted-foreground [&_time]:tabular-nums',
  nota: 'm-0 px-0.5 text-xs',
};

/** Vista previa del recibo sobre la «mesa». */
export const PREV = {
  raiz: 'sticky top-0 flex flex-col items-center gap-2 overflow-hidden rounded-2xl fondo-mesa px-2 pt-3.5 pb-4 max-md:static',
  titulo: 'm-0 flex items-center gap-1.5 self-start text-xs font-bold text-muted-foreground',
  papel: (formato: string, sellado: boolean) => cn('papel-recibo', `is-${formato}`, sellado && 'animable:animate-asienta'),
};

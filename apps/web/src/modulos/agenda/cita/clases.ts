/**
 * Clases de Tailwind de la ventana de cita (ModalCita) y de las piezas que comparte con el cobro (plan CSS propio,
 * fase C, ronda C-ag3). ag-slot e is-on quedan como gancho: Horario.tsx busca el horario elegido con ellos.
 * R7: el acento queda en rellenos e indicadores; el texto va en el color de lectura.
 */
import { cn } from '@/lib/utils';

const ENFOQUE = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export const FORM = {
  raiz: 'flex flex-col gap-4.5',
  seccion:
    'flex flex-col gap-2.5 border-b border-border pb-4.5 last:border-b-0 last:pb-0 [&>h3]:m-0 [&>h3]:flex [&>h3]:items-center [&>h3]:gap-1.5 [&>h3]:text-xs [&>h3]:tracking-wider [&>h3]:text-muted-foreground [&>h3]:uppercase [&>h3_small]:ml-auto [&>h3_small]:font-bold [&>h3_small]:tracking-normal [&>h3_small]:text-foreground [&>h3_small]:normal-case [&>h3_small]:tabular-nums [&>.ck-search]:flex-none',
  /* Rejilla de campos (ck-grid): cada campo en columna, sin margen; los de solo lectura un poco más tenues */
  campos: 'gap-x-3 gap-y-2.5 [&_.ck-field]:m-0 [&_.ck-field]:flex [&_.ck-field]:flex-col [&_.ck-field]:gap-1 [&_.ck-field>*]:flex-none [&_input[readonly]]:opacity-80',
  lector: 'ml-auto',
  mas: 'group/mas [&_summary]:cursor-pointer [&_summary]:list-none [&_summary]:text-xs [&_summary]:font-bold [&_summary]:text-foreground open:[&_summary]:mb-2 [&_summary::-webkit-details-marker]:hidden',
  opciones: 'flex flex-wrap items-center gap-x-5 gap-y-2.5',
  duracion: 'inline-flex items-center gap-1.5 text-xs text-muted-foreground [&_.ck-input]:w-17 [&_.ck-input]:text-right',
  pie: 'inline-flex items-center gap-1.5 text-sm text-muted-foreground max-sm:hidden [&_b]:text-base [&_b]:text-foreground [&_b]:tabular-nums',
  edad: 'text-xs font-medium text-muted-foreground',
};

/** Aviso bajo un campo (cédula válida, pasaporte, hora fuera del horario, autorización de la ARS). */
export const nota = (tono: 'ok' | 'mal' | 'info' | 'aviso') =>
  cn(
    'mt-1 inline-flex items-center gap-1 text-xs font-semibold [&_.crm-ico]:size-3.25',
    tono === 'ok' && 'text-ok',
    tono === 'mal' && 'text-destructive-texto',
    tono === 'info' && 'text-muted-foreground',
    tono === 'aviso' && 'text-aviso',
  );

/** Botón de un horario (también los métodos de pago del cobro). */
export const horario = (on: boolean, grande?: boolean) =>
  cn(
    `ag-slot cursor-pointer rounded-lg border border-border bg-card px-1 py-1.5 text-xs text-foreground tabular-nums transition duration-200 ease-rebote enabled:hover:-translate-y-px enabled:hover:border-primary enabled:active:scale-95 disabled:cursor-not-allowed disabled:line-through disabled:opacity-35 ${ENFOQUE}`,
    on && 'is-on border-primary bg-primary bg-degradado font-bold text-primary-foreground enabled:hover:translate-y-0',
    grande && 'px-2 py-2 text-sm',
  );

export const HORAS = {
  fila: 'flex flex-wrap items-center gap-2.5',
  caja: 'relative',
  lista: 'grid max-h-42 grid-cols-horas gap-1.5 overflow-y-auto px-0.5 py-1 scroll-oculto',
  otras: 'mt-2 flex flex-wrap items-center gap-1.5',
};

export const LINEA = {
  fila: 'grid grid-cols-linea items-center gap-2',
  costo: 'text-right tabular-nums',
  medico: 'max-sm:col-span-full max-sm:row-start-2',
  descuentoBoton: (on: boolean) => cn(on && 'bg-primary/12 text-foreground'),
  descuento:
    'col-span-full mt-0.5 mb-1 flex flex-wrap items-center gap-2 rounded-xl text-xs border border-dashed border-primary/30 bg-primary/6 px-2.5 py-2 [&>svg]:size-4 [&>svg]:text-muted-foreground [&_.ck-input]:h-8 [&_.ck-input]:w-26 [&_.ck-input]:flex-none',
  tipo: 'inline-flex rounded-full bg-foreground/7 p-0.5 [&_button]:cursor-pointer [&_button]:rounded-full [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-2.5 [&_button]:py-1 [&_button]:text-xs [&_button]:font-bold [&_button]:text-muted-foreground [&_button]:transition-colors [&_button[aria-checked=true]]:bg-card [&_button[aria-checked=true]]:text-foreground [&_button[aria-checked=true]]:shadow-xs',
  neto: 'ml-auto inline-flex items-baseline gap-1.5 text-foreground tabular-nums [&_small]:font-medium [&_small]:text-muted-foreground [&_small]:line-through',
};

export const TOTAL = {
  fila: 'flex flex-wrap items-center gap-x-3 gap-y-2 pt-1 [&>.ck-input]:min-w-0 [&>.ck-input]:flex-1 [&>.ck-input]:basis-40',
  valor: 'w-26 flex-none! basis-auto! text-right',
  neto: 'ml-auto flex flex-col items-end tabular-nums [&_small]:text-xs [&_small]:text-muted-foreground [&_small]:line-through [&_b]:text-lg',
};

export const SEGURO = {
  lista: 'm-0 mt-2 grid list-none p-0 [&_li]:flex [&_li]:min-w-0 [&_li]:flex-wrap [&_li]:items-center [&_li]:justify-between [&_li]:gap-x-3.5 [&_li]:gap-y-2 [&_li]:border-b [&_li]:border-border [&_li]:py-2 [&_li>span]:grid [&_li>span]:min-w-0 [&_li>span]:wrap-anywhere [&_li>span_small]:text-xs [&_li>span_small]:text-muted-foreground',
  valor: 'flex items-center gap-2 text-sm text-muted-foreground [&_.ck-input]:w-32 [&_.ck-input]:max-w-full',
  total: 'mt-2 mb-0 [&_b]:text-foreground [&_b]:tabular-nums',
};

export const DUP = {
  raiz: 'mt-3 grid gap-2 rounded-2xl border border-aviso/28 bg-aviso/9 px-3.5 py-3',
  titulo: 'flex items-center gap-1.5 text-sm [&_.crm-ico]:flex-none [&_.crm-ico]:text-aviso',
  item: 'flex flex-wrap items-center justify-between gap-2',
  quien: 'grid min-w-0 flex-1 basis-48 [&_small]:text-xs [&_small]:wrap-anywhere [&_small]:text-muted-foreground',
  acciones: 'flex flex-wrap gap-1.5',
};

export const REPETIR = {
  fila: 'mt-3 flex flex-wrap items-end gap-x-3.5 gap-y-2.5 [&_.ck-field]:min-w-0 [&_.ck-field]:flex-initial',
  cada: '[&_.ck-input]:w-24',
  ver: 'flex items-end',
  fechas: 'mt-3 flex flex-wrap gap-1.5',
  fecha: (ok: boolean) =>
    cn(
      'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold wrap-anywhere [&_.crm-ico]:size-3.25 [&_.crm-ico]:flex-none',
      ok ? 'bg-ok/10 text-ok' : 'bg-aviso/12 text-aviso',
    ),
};

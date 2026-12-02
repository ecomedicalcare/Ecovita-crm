/**
 * Clases de Tailwind que la ventana de cita comparte con el cobro (plan CSS propio, fase C). ag-slot e is-on quedan como
 * gancho: Horario.tsx busca el horario elegido con ellos. Lo demás de la cita va con las piezas del kit.
 * R7: el acento queda en rellenos e indicadores; el texto va en el color de lectura.
 */
import { cn } from '@/lib/utils';

const ENFOQUE = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export const FORM = {
  /* Rejilla de campos (ck-grid) del cobro: cada campo en columna, sin margen; los de solo lectura un poco más tenues */
  campos:
    'gap-x-3 gap-y-2.5 [&_.ck-field]:m-0 [&_.ck-field]:flex [&_.ck-field]:flex-col [&_.ck-field]:gap-1 [&_.ck-field>*]:flex-none [&_input[readonly]]:opacity-80',
  pie: 'inline-flex items-center gap-1.5 text-sm text-muted-foreground max-sm:hidden [&_b]:text-base [&_b]:text-foreground [&_b]:tabular-nums',
};

/** Botón de un horario (también los métodos de pago del cobro). */
export const horario = (on: boolean, grande?: boolean) =>
  cn(
    `ag-slot cursor-pointer rounded-lg border border-border bg-card px-1 py-1.5 text-xs text-foreground tabular-nums transition duration-200 ease-rebote enabled:hover:-translate-y-px enabled:hover:border-primary enabled:active:scale-95 disabled:cursor-not-allowed disabled:line-through disabled:opacity-35 ${ENFOQUE}`,
    on && 'is-on border-primary bg-primary bg-degradado font-bold text-primary-foreground enabled:hover:translate-y-0',
    grande && 'px-2 py-2 text-sm',
  );

export const DUP = {
  raiz: 'grid gap-2 rounded-2xl border border-aviso/28 bg-aviso/9 px-3.5 py-3',
  titulo: 'flex items-center gap-1.5 text-sm [&_.crm-ico]:flex-none [&_.crm-ico]:text-aviso',
  item: 'flex flex-wrap items-center justify-between gap-2',
  quien: 'grid min-w-0 flex-1 basis-48 [&_small]:text-xs [&_small]:wrap-anywhere [&_small]:text-muted-foreground',
  acciones: 'flex flex-wrap gap-1.5',
};

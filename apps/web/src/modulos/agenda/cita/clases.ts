/**
 * Clases de Tailwind que le quedan a la ventana de cita (plan CSS propio, fase C). ag-slot e is-on quedan como
 * gancho: Horario.tsx busca el horario elegido con ellos. Lo demás de la cita va con las piezas del kit.
 * R7: el acento queda en rellenos e indicadores; el texto va en el color de lectura.
 */
import { cn } from '@/lib/utils';

const ENFOQUE = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export const FORM = {
  pie: 'inline-flex items-center gap-1.5 text-sm text-muted-foreground max-sm:hidden [&_b]:text-base [&_b]:text-foreground [&_b]:tabular-nums',
};

/** Botón de un horario libre. */
export const horario = (on: boolean) =>
  cn(
    `ag-slot cursor-pointer rounded-md border border-border bg-card px-1 py-1.5 text-xs text-foreground tabular-nums transition duration-200 ease-rebote enabled:hover:-translate-y-px enabled:hover:border-primary enabled:active:scale-95 disabled:cursor-not-allowed disabled:line-through disabled:opacity-35 ${ENFOQUE}`,
    on && 'is-on border-primary bg-primary bg-degradado font-bold text-primary-foreground enabled:hover:translate-y-0',
  );

export const DUP = {
  raiz: 'grid gap-2 rounded-2xl border border-aviso/28 bg-aviso/9 px-3.5 py-3',
  titulo: 'flex items-center gap-1.5 text-sm [&_.crm-ico]:flex-none [&_.crm-ico]:text-aviso',
  item: 'flex flex-wrap items-center justify-between gap-2',
  quien: 'grid min-w-0 flex-1 basis-48 [&_small]:text-xs [&_small]:wrap-anywhere [&_small]:text-muted-foreground',
  acciones: 'flex flex-wrap gap-1.5',
};

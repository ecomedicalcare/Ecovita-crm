/**
 * Clases de Tailwind de los paneles de la Agenda (plan CSS propio, fase C, ronda C-ag4c): avisos y recordatorios,
 * lista de espera, cobro, exportar, el aviso de insumos o facturas por revisar y la alerta de alergias.
 * R7: el acento queda en rellenos, bordes e indicadores; el texto va en el color de lectura.
 */
import { cn } from '@/lib/utils';

/** Sección dentro de un panel lateral: sin la caja que el kit le pone a <section>. */
const SECCION_PLANA = 'rounded-none! border-x-0! border-t-0! bg-transparent! shadow-none!';

export const AVI = {
  raiz: 'flex flex-col gap-4',
  corte: (on: boolean) =>
    cn(
      'grid grid-cols-cobro items-center gap-3 rounded-2xl px-4 py-3.5 [&>.crm-ico]:size-5.5 [&_div]:flex [&_div]:flex-col [&_div]:gap-0.5 [&_small]:text-xs [&_small]:leading-snug [&_small]:text-muted-foreground',
      on ? 'bg-destructive/12 [&>.crm-ico]:text-destructive-texto' : 'bg-aviso/12 [&>.crm-ico]:text-aviso',
    ),
  hub: 'flex items-center gap-3 px-4 py-3.5 text-foreground no-underline [&>span:first-child]:grid [&>span:first-child]:size-9.5 [&>span:first-child]:flex-none [&>span:first-child]:place-items-center [&>span:first-child]:rounded-xl [&>span:first-child]:bg-festivo/14 [&>span:first-child]:text-festivo [&>span:nth-child(2)]:flex [&>span:nth-child(2)]:min-w-0 [&>span:nth-child(2)]:flex-1 [&>span:nth-child(2)]:flex-col [&_small]:text-muted-foreground',
  seccion: `${SECCION_PLANA} flex flex-col gap-2 border-b border-border p-0! pt-1.5! pb-4! last:border-b-0`,
  canales: 'm-0 grid list-none gap-2.5 p-0 [&_li]:grid [&_li]:grid-cols-cobro [&_li]:items-center [&_li]:gap-x-2.5 [&_li]:gap-y-1 [&_li]:border-b [&_li]:border-border [&_li]:py-2.5 [&_small]:col-span-2 [&_small]:col-start-2 [&_small]:text-xs [&_small]:text-muted-foreground',
  resumen: 'mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary/7 px-3.75 py-3 [&>span]:flex [&>span]:min-w-0 [&>span]:flex-1 [&>span]:basis-64 [&>span]:flex-col [&>span]:gap-0.5 [&_small]:text-xs [&_small]:leading-snug [&_small]:text-muted-foreground',
};

export const ESP = {
  form: 'mb-2.5 flex flex-col gap-2 border-b border-border/80 pb-3.5',
  acciones: 'flex justify-end gap-1.5',
  lista: 'm-0 flex list-none flex-col p-0',
  item: 'flex items-center gap-2.5 border-b border-border/80 py-3',
  texto: 'flex min-w-0 flex-1 flex-col gap-0.5 [&_small]:text-xs [&_small]:text-muted-foreground',
  contactado: 'text-xs font-semibold text-info',
  botones: 'flex items-center gap-1',
};

export const COBRO = {
  raiz: 'flex flex-col gap-4 [&_.ck-field]:m-0 [&_.ck-field]:flex [&_.ck-field]:flex-col [&_.ck-field]:gap-1',
  monto: 'm-0 flex flex-col items-center gap-0.5 border-b border-border pt-1.5 pb-4 text-center [&_small]:text-xs [&_small]:tracking-wider [&_small]:text-muted-foreground [&_small]:uppercase [&_b]:text-3xl [&_b]:leading-normal [&_b]:tracking-tight [&_b]:tabular-nums [&_span]:max-w-64 [&_span]:text-xs [&_span]:leading-normal [&_span]:text-muted-foreground',
  seccion: 'm-0 min-w-0 border-0 p-0 [&_legend]:mb-2 [&_legend]:p-0 [&_legend]:text-xs [&_legend]:font-bold [&_legend]:text-foreground',
  metodos: 'grid grid-cols-metodos-pago gap-1.5',
};

export const EXP = {
  raiz: 'flex flex-col gap-4',
  seccion: 'flex flex-col gap-2 [&+&]:border-t [&+&]:border-border [&+&]:pt-4 [&_h4]:m-0 [&_h4]:flex [&_h4]:items-center [&_h4]:gap-1.5 [&_h4]:text-sm [&_h4_svg]:size-4 [&_h4_svg]:text-muted-foreground',
  rango: 'grid grid-cols-2 gap-2.5 [&_.ck-label]:grid [&_.ck-label]:gap-1',
  columnas: 'grid grid-cols-columnas-export gap-1.5',
  columna: (on: boolean) =>
    cn(
      'flex cursor-pointer items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-dato transition-colors [&_input]:accent-primary',
      on && 'border-primary/45 bg-primary/7 font-semibold',
    ),
  fila: 'flex flex-wrap items-center justify-between gap-2.5',
  acciones: 'flex flex-wrap justify-end gap-2',
};

/** Aviso ámbar bajo la cabecera (insumos que faltan, facturas por revisar). */
export const AVISO = {
  raiz: 'mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-aviso/40 bg-aviso/8 px-3 py-2.5',
  icono: 'grid size-8 flex-none place-items-center rounded-md bg-aviso/16 text-aviso',
  texto: 'flex min-w-0 flex-1 basis-72 flex-col gap-0.5 text-xs text-foreground [&_b]:text-dato [&_span]:wrap-anywhere [&_span]:text-muted-foreground',
};

export const ALERTA = 'flex items-center gap-1.5 rounded-xl bg-destructive/10 px-2.5 py-2 text-xs font-semibold text-destructive-texto';

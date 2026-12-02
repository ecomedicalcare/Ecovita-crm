/**
 * Clases de Tailwind del panel de detalle de la cita, su línea de avance, sus documentos y la pastilla de origen
 * (plan CSS propio, fase C, ronda C-ag4b). El acento del panel es el color del estado de la cita (Drawer acento).
 */
import { cn } from '@/lib/utils';

/** Pastilla «Web» / «Admin»: ag-origen queda como gancho (el chip del Mes le ajusta el margen). */
export const origen = (web: boolean) =>
  cn(
    'ag-origen inline-flex items-center gap-0.75 rounded-full px-1.5 py-px align-middle text-2xs leading-normal font-bold tracking-wide [&_svg]:size-3',
    web ? 'bg-web/14 text-web dark:text-web-claro' : 'bg-muted-foreground/12 text-muted-foreground',
  );

export const DET = {
  raiz: 'flex flex-col gap-4',
  acciones: 'flex flex-wrap gap-1.5 border-b border-border/80 pb-3.5',
  datos: 'm-0 grid grid-cols-tecla-texto gap-x-3 gap-y-1.5 text-sm [&_dd]:m-0 [&_dt]:inline-flex [&_dt]:items-center [&_dt]:gap-1.5 [&_dt]:text-xs [&_dt]:leading-normal [&_dt]:text-muted-foreground',
  seccion:
    'rounded-none! border-x-0! border-t-0! border-b border-border/80 bg-transparent! p-0! pb-3.5! shadow-none! last-of-type:border-b-0 [&_h5]:mt-0 [&_h5]:mb-1.5 [&_h5]:flex [&_h5]:items-center [&_h5]:gap-1.5 [&_h5]:text-xs [&_h5]:tracking-wider [&_h5]:text-muted-foreground [&_h5]:uppercase [&_p]:my-1 [&_p]:text-sm',
  estudios: 'm-0 list-none p-0 [&_li]:grid [&_li]:grid-cols-contenido-accion [&_li]:gap-x-2.5 [&_li]:gap-y-0 [&_li]:border-b [&_li]:border-dashed [&_li]:border-border/80 [&_li]:py-1.5 [&_li]:text-sm [&_small]:col-start-1 [&_small]:text-xs [&_small]:text-muted-foreground [&_li>span]:col-start-2 [&_li>span]:row-start-1 [&_li>span]:tabular-nums',
  total: 'flex flex-wrap items-center gap-x-3 gap-y-1 [&_small]:basis-full [&_small]:text-muted-foreground',
  contacto: 'mb-1.5 flex flex-wrap gap-1.5',
  paciente: 'flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground [&_span]:inline-flex [&_span]:items-center [&_span]:gap-1',
  imagen: 'max-w-full rounded-md outline outline-black/10 -outline-offset-1',
  historial: 'm-0 list-none p-0 text-xs leading-normal [&_li]:flex [&_li]:flex-wrap [&_li]:gap-x-1.5 [&_li]:gap-y-0.5 [&_li]:py-1 [&_small]:ml-auto [&_small]:text-muted-foreground',
  fallo: '[&_b]:text-destructive-texto',
  cobro: 'mt-2 flex flex-wrap gap-1.5',
};

/** Avance de la cita (Agendada → Completada): la barra del paso hecho se pinta con el acento. */
export const AVANCE = {
  raiz: 'm-0 mt-1 mb-2.5 grid list-none grid-cols-5 gap-1 p-0',
  paso: (hecho: boolean) =>
    cn(
      'grid min-w-0 justify-items-center gap-1 text-center text-2xs leading-normal text-muted-foreground [&_span]:leading-tight [&_span]:wrap-anywhere [&_i]:h-1.25 [&_i]:w-full [&_i]:rounded-full',
      hecho ? 'font-semibold text-foreground [&_i]:bg-acento' : '[&_i]:bg-muted-foreground/22',
    ),
};

/** Documentos de la cita (facturas, PACS, evaluación, insumos); cada li puede llevar is-off (anulada) o is-mal. */
export const DOCS =
  'm-0 mt-1.5 grid list-none gap-1.5 p-0 [&>li]:flex [&>li]:items-center [&>li]:gap-2.25 [&>li]:rounded-lg [&>li]:bg-acento/6 [&>li]:px-2.25 [&>li]:py-1.5 [&>li>.crm-ico]:flex-none [&>li>.crm-ico]:text-muted-foreground [&>li.is-mal>.crm-ico]:text-aviso [&>li.is-off]:opacity-55 [&_li>span]:grid [&_li>span]:min-w-0 [&_li>span]:flex-1 [&_li>span]:text-dato [&_small]:text-xs [&_small]:wrap-anywhere [&_small]:text-muted-foreground';

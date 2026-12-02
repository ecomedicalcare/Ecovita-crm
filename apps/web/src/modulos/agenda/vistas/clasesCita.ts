/**
 * Clases de Tailwind de una cita en la rejilla (ag-bloque) y de las burbujas del médico (plan CSS propio, C-ag2a).
 * El color de la cita llega en --k (bg-k, border-k…); la cita compacta se ajusta a su ancho con @container.
 */
import { cn } from '@/lib/utils';

export interface OpcCita {
  plano?: boolean; corto?: boolean; detalle?: boolean; urgente?: boolean; movible?: boolean; estado?: 'hueco' | 'provisional';
}

export const cita = (o: OpcCita) =>
  cn(
    'ag-bloque group/cita absolute z-2 flex cursor-pointer flex-col gap-px overflow-hidden rounded-lg border-0 border-l-3 border-k bg-k-suave px-1.5 py-1 text-left text-foreground shadow-cita transition duration-150 hover:z-4 hover:-translate-y-0.5 hover:shadow-cita-alzada focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:select-none',
    !o.detalle && '@container',
    o.plano && 'static',
    o.urgente && 'ring-1 ring-destructive ring-inset',
    o.movible && 'cursor-grab active:cursor-grabbing',
    o.corto && 'flex-row items-center gap-1.5 py-0',
    o.detalle && 'gap-0.5 rounded-xl px-2.5 py-1.5',
    o.estado === 'hueco' && 'pointer-events-none z-1 opacity-40 shadow-none! outline-2 -outline-offset-2 outline-k outline-dashed saturate-50',
    o.estado === 'provisional' && 'z-5 animate-provisional motion-reduce:animate-none',
  );

export const CITA = {
  hora: 'flex min-w-0 shrink-0 items-center gap-1 text-2xs leading-tight font-bold whitespace-nowrap text-k-tinta',
  horaTexto: 'min-w-0 truncate @max-cita-m:text-micro @max-cita-s:hidden',
  turno: 'rounded-sm bg-k-relleno px-1 text-primary-foreground not-italic @max-cita-l:hidden',
  nombre: (corto?: boolean) =>
    cn('flex items-center gap-0.5 truncate text-xs leading-tight @max-cita-m:text-2xs', corto && 'min-w-0'),
  estudio: (corto?: boolean, detalle?: boolean) =>
    cn(
      'truncate text-2xs leading-tight text-muted-foreground @max-cita-l:hidden',
      corto && 'hidden',
      detalle && 'pr-5.5 text-xs',
    ),
  /* Vista Día con espacio: hora — paciente · duración, estudio y costo, y una línea de datos */
  linea1: 'flex min-w-0 items-baseline gap-0.5 truncate pr-5.5 text-sm [&_small]:ml-1 [&_small]:text-2xs [&_small]:text-muted-foreground',
  horaDet: 'text-foreground',
  nombreDet: 'flex items-center gap-0.5 text-k-tinta',
  separador: 'text-muted-foreground',
  turnoDet: 'ml-1.5 rounded-sm bg-k-relleno px-1 text-2xs font-bold text-primary-foreground not-italic',
  datos:
    'flex max-h-4.5 min-w-0 flex-wrap gap-x-3 gap-y-0.5 overflow-hidden pr-5.5 text-2xs leading-tight text-muted-foreground [&_span]:inline-flex [&_span]:items-center [&_span]:gap-1 [&_span]:whitespace-nowrap [&_svg]:size-3',
  pagado: 'font-semibold text-ok',
  pendiente: 'font-semibold text-aviso',
  /* Asa para estirar la duración: rayita que aparece al pasar sobre la cita (siempre un poco en táctil) */
  asa: (manual?: boolean) =>
    cn(
      'ag-arr-asa absolute inset-x-0 bottom-0 h-1.75 cursor-ns-resize touch-none after:absolute after:bottom-0.5 after:left-1/2 after:-ml-2.75 after:h-0.75 after:w-5.5 after:rounded-sm after:bg-current after:opacity-0 after:transition-opacity group-hover/cita:after:opacity-35 pointer-coarse:h-3 pointer-coarse:after:opacity-30',
      manual && 'after:opacity-45',
    ),
};

/** Burbujas con la inicial de cada médico: arriba a la derecha (Día), en la línea de la hora (compacta) o en el chip del Mes. */
export const burbujas = (donde: 'detalle' | 'compacta' | 'chip') =>
  cn(
    'ag-med inline-flex flex-row-reverse [&>i]:grid [&>i]:place-items-center [&>i]:rounded-full [&>i]:bg-m-relleno [&>i]:font-extrabold [&>i]:text-primary-foreground [&>i]:not-italic',
    donde === 'detalle' && 'absolute top-1 right-1 [&>i]:-ml-1.25 [&>i]:size-4.5 [&>i]:text-2xs [&>i]:ring-2 [&>i]:ring-card',
    donde === 'compacta' &&
      'static ml-auto flex-none [&>i]:-ml-1 [&>i]:size-3.75 [&>i]:text-micro [&>i]:ring-2 [&>i]:ring-card @max-cita-m:[&>i:not(:first-child)]:hidden',
    donde === 'chip' && 'static ml-auto [&>i]:-ml-1 [&>i]:size-3.5 [&>i]:text-micro [&>i]:ring-1 [&>i]:ring-card',
  );

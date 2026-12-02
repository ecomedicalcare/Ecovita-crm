/**
 * Clases de Tailwind del «Resumen de la vista» (plan CSS propio, fase C, ronda C-ag4b): cuatro tarjetas que se voltean
 * para explicar su número. El panel lo ubica usePopCentro (en el celular baja como hoja con is-hoja).
 * R7: el acento queda en rellenos e indicadores; el texto va en el color de lectura.
 */
import { cn } from '@/lib/utils';

export const RV = {
  panel:
    'fixed z-1200 tam-panel-resumen overflow-auto scroll-oculto border border-border bg-card p-4 sombra-panel animable:animate-panel [&.is-hoja]:inset-x-3 [&.is-hoja]:top-auto! [&.is-hoja]:bottom-3 [&.is-hoja]:left-3! [&.is-hoja]:max-h-4/5 [&.is-hoja]:w-auto [&.is-hoja]:origin-bottom',
  cabeza: 'mb-3 flex items-center justify-between [&_div]:flex [&_div]:flex-col [&_small]:text-xs [&_small]:font-bold [&_small]:tracking-wider [&_small]:text-muted-foreground [&_small]:uppercase [&_b]:text-lg [&_b]:leading-normal [&_b]:font-extrabold',
  cargando: 'size-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary',
  mazo: 'grid grid-cols-2 gap-3 perspective-distant max-sm:grid-cols-1',
  tarjeta: 'group/carta relative min-h-46 rounded-2xl transform-3d animable:animate-carta',
  giro: (vuelta: boolean) =>
    cn(
      'absolute inset-0 cursor-pointer rounded-2xl border-0 bg-transparent p-0 text-left text-inherit transform-3d transition-transform duration-700 ease-suave focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary motion-reduce:transition-none',
      vuelta && 'rotate-y-180',
    ),
  cara: (reverso?: boolean) =>
    cn(
      'absolute inset-0 flex flex-col gap-1.5 overflow-hidden rounded-2xl border border-border px-3.75 py-3.5 backface-hidden group-hover/carta:shadow-mes-alzado [&_p]:m-0 [&_p]:text-sm [&_p]:leading-normal [&_small]:text-xs [&_small]:text-muted-foreground',
      reverso ? 'rotate-y-180 cara-reverso' : 'cara-tarjeta',
    ),
  titulo: 'flex items-center gap-1.5 text-xs! font-extrabold tracking-wide text-muted-foreground uppercase [&_svg:last-child]:ml-auto [&_svg:last-child]:opacity-50',
  numero: (texto?: boolean) => cn('font-extrabold tracking-tight tabular-nums', texto ? 'text-lg leading-tight' : 'text-2xl leading-normal'),
  lista: 'm-0 mt-1 grid list-none gap-1 border-t border-border p-0 pt-1.5 [&_li]:flex [&_li]:justify-between [&_li]:gap-2 [&_li]:text-xs [&_li]:leading-normal [&_li]:text-muted-foreground [&_li>span]:inline-flex [&_li>span]:min-w-0 [&_li>span]:items-center [&_li>span]:gap-1 [&_li>span]:truncate [&_em]:opacity-75 [&_em]:not-italic [&_b]:text-foreground [&_b]:tabular-nums',
  pendiente: 'text-aviso! [&_b]:text-aviso!',
  estados: 'mt-1 grid grid-cols-3 gap-1.5 [&>span]:flex [&>span]:flex-col [&>span]:items-center [&>span]:gap-0.5 [&>span]:rounded-lg [&>span]:px-1 [&>span]:py-2 [&>span]:text-xs [&>span]:text-muted-foreground [&_b]:text-xl [&_b]:leading-normal [&_b]:font-extrabold',
  origen: 'mt-1.5 inline-flex items-center gap-1 text-muted-foreground [&_svg]:size-3.5',
  promedio: 'mt-auto flex items-baseline justify-between rounded-md bg-primary/10 px-2.5 py-2 text-xs leading-normal [&_b]:text-base [&_b]:text-foreground',
};

/** Cada estado en «Citas», con su color semántico (no cambia con la paleta). */
export const ESTADO_RV = {
  ok: 'bg-ok/12 [&_b]:text-ok',
  can: 'bg-muted-foreground/12 [&_b]:text-muted-foreground',
  ns: 'bg-destructive/12 [&_b]:text-destructive',
};

/** Botón abierto o con filtros activos: se ve presionado (gris cóncavo, sin la paleta; Carlos, 2-dic-2026). */
export const HUNDIDO = 'border-border/60! bg-hondo! shadow-hondo! hover:bg-hondo!';

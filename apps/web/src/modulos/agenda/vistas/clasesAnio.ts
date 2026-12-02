/**
 * Clases de Tailwind de la vista Año y de su resumen (plan CSS propio, fase C, ronda C-ag2b). Utilidades propias en
 * estilos/tokens-agenda.css (inclinable, mes-actual, animate-*). R7: el acento queda en rellenos e indicadores.
 */
import { cn } from '@/lib/utils';

const PUNTO = { pendiente: 'bg-aviso', confirmada: 'bg-info', completada: 'bg-ok', cancelada: 'bg-muted-foreground' } as const;

export const ANIO = {
  raiz: 'flex flex-col gap-4.5 px-4 pt-4 pb-5.5',
  cab: 'text-center',
  nav: 'inline-flex items-center gap-3',
  titulo: 'm-0 text-anio font-extrabold tracking-tight perspective-distant [&>span]:inline-block animable:[&>span]:animate-anio',
  sub: 'mt-1.5 mb-0 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground [&>b]:text-foreground',
  vivo: 'ml-1 inline-flex items-center gap-1 rounded-full bg-ok/12 px-2 py-px text-2xs font-bold text-ok [&>i]:size-1.75 [&>i]:rounded-full [&>i]:bg-current animable:[&>i]:animate-late',
  meses: 'grid grid-cols-meses gap-4 perspective-distant',
  mes: (actual: boolean) =>
    cn(
      'relative flex min-w-0 flex-col rounded-2xl border border-border bg-card p-3 shadow-mes transform-3d inclinable hover:border-primary/35 hover:shadow-mes-alzado animable:animate-mes',
      actual && 'mes-actual border-primary/55 hover:shadow-none',
    ),
  mesTitulo: (actual: boolean) =>
    cn(
      'mb-2 flex translate-z-4.5 cursor-pointer flex-wrap items-center justify-center gap-1.5 rounded-lg border-0 bg-transparent px-1 py-0.5 font-extrabold text-foreground capitalize transition-colors hover:bg-primary/12',
      actual && 'underline decoration-primary decoration-2 underline-offset-4',
    ),
  cuenta: 'rounded-full bg-foreground/7 px-2 py-px text-2xs text-muted-foreground',
  esteMes:
    'inline-flex items-center gap-1 rounded-full border border-primary/38 bg-primary/12 px-2 py-px text-2xs font-bold text-foreground normal-case before:size-1.5 before:rounded-full before:bg-primary animable:before:animate-late',
  dias: 'grid flex-1 translate-z-2.5 auto-rows-dia grid-cols-7 gap-0.5 [&>i]:self-end [&>i]:text-center [&>i]:text-2xs [&>i]:font-bold [&>i]:text-muted-foreground [&>i]:not-italic',
  dia: (o: { hoy: boolean; citas: boolean; festivo: boolean; nolab: boolean }) =>
    cn(
      'relative flex cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-xs text-muted-foreground transition duration-200 ease-rebote hover:z-1 hover:-translate-y-0.75 hover:scale-112 hover:bg-card hover:text-foreground hover:shadow-md active:scale-92',
      o.citas && 'font-extrabold text-foreground',
      o.festivo && 'bg-festivo/14 font-bold text-festivo',
      o.nolab && 'bg-rayado-dia text-muted-foreground/70',
      o.hoy && 'bg-primary bg-degradado font-extrabold text-primary-foreground ring-3 ring-primary/25 hover:bg-primary hover:text-primary-foreground',
    ),
  punto: (p: keyof typeof PUNTO, hoy: boolean) =>
    cn('absolute bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full', hoy ? 'bg-primary-foreground' : PUNTO[p]),
};

export const RES = {
  titulo: 'mt-1.5 mb-3 flex items-center gap-2 text-base font-extrabold',
  grid: 'grid grid-cols-resumen gap-4 perspective-distant',
  tarjeta: 'relative flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 shadow-xs inclinable hover:shadow-mes-alzado',
  cabeza: 'm-0 flex items-center gap-1.5 text-xs font-bold text-muted-foreground',
  vacio: 'my-4 text-center text-sm text-muted-foreground',
  leyenda:
    'm-0 grid list-none gap-1 p-0 [&_li]:grid [&_li]:grid-cols-leyenda [&_li]:items-center [&_li]:gap-2 [&_li]:text-xs [&_i]:size-2.25 [&_i]:rounded-full [&_em]:text-right [&_em]:text-muted-foreground [&_em]:not-italic',
  monto: 'text-2xl font-extrabold tracking-tight tabular-nums',
  nota: 'text-xs text-muted-foreground',
  metodos:
    'm-0 grid list-none gap-1 border-t border-border p-0 pt-2 [&_li]:flex [&_li]:justify-between [&_li]:gap-2 [&_li]:text-xs [&_li]:text-muted-foreground [&_li>span]:inline-flex [&_li>span]:items-center [&_li>span]:gap-1 [&_b]:text-foreground [&_b]:tabular-nums',
  pendiente: 'text-aviso! [&_b]:text-aviso!',
  top: 'grid gap-2 [&>div]:flex [&>div]:items-center [&>div]:gap-2.5 [&_p]:m-0 [&_p]:flex [&_p]:min-w-0 [&_p]:flex-1 [&_p]:flex-col [&_p_b]:truncate [&_p_b]:text-sm [&_p_small]:text-xs [&_p_small]:text-muted-foreground [&_em]:text-sm [&_em]:font-extrabold [&_em]:not-italic [&_em]:tabular-nums',
  icono: 'grid size-8 flex-none place-items-center rounded-xl bg-primary/12 text-foreground',
};

export const DONA = {
  raiz: 'relative mx-auto my-1 w-44 max-w-full [&_svg]:block [&_svg]:w-full [&_svg]:-rotate-90 [&_circle]:fill-none [&_circle]:stroke-12 animable:[&_circle]:animate-dona',
  base: 'stroke-foreground/7 animate-none!',
  centro: 'absolute inset-0 flex flex-col items-center justify-center [&_b]:text-2xl [&_b]:font-extrabold [&_span]:text-xs [&_span]:text-muted-foreground',
};

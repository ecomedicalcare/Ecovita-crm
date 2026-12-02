/**
 * Clases de Tailwind de la Agenda (plan CSS propio, fase C, ronda C-ag1): cabecera, indicadores, barra de herramientas,
 * marco del calendario y totales. Un solo lugar para que las vistas que vienen (C-ag2) usen las mismas.
 * R7: el acento no pinta texto ni íconos; va en rellenos e indicadores.
 */

/** Indicador de la franja de hoy (citas de hoy, la que sigue, inasistencia, más pedido). */
export const KPI =
  'inline-flex min-w-0 items-center gap-2 rounded-xl border border-border/70 bg-card/80 py-1.5 pr-3 pl-1.5 shadow-xs transition duration-200 ease-rebote hover:border-primary/30 animable:hover:-translate-y-px max-md:min-w-0 max-md:flex-1 max-md:basis-2/5 [&>i]:grid [&>i]:size-7.5 [&>i]:flex-none [&>i]:place-items-center [&>i]:rounded-lg [&>i]:bg-primary/14 [&>i]:text-foreground [&>i]:not-italic [&>i_svg]:size-4 [&>span]:flex [&>span]:min-w-0 [&>span]:flex-col [&>span]:leading-tight [&_small]:text-2xs [&_small]:tracking-wide [&_small]:text-muted-foreground [&_small]:uppercase [&_small]:break-words [&_b]:max-w-72 [&_b]:truncate [&_b]:text-sm [&_b]:text-foreground max-md:[&_b]:max-w-none';

/** Grupo de la barra de herramientas, con su rayita separadora (vertical; horizontal si la barra es angosta). */
export const GRUPO =
  'relative flex min-w-0 flex-wrap items-center justify-end gap-x-1.5 gap-y-1 px-3 max-sm:px-1.5 @max-2xl:basis-full @max-2xl:justify-start @max-2xl:px-0.5 @max-2xl:pt-2';
export const SEPARADOR =
  'before:absolute before:inset-y-1.5 before:left-0 before:w-px before:bg-border @max-2xl:before:inset-x-0 @max-2xl:before:top-0 @max-2xl:before:bottom-auto @max-2xl:before:h-px @max-2xl:before:w-auto';

/** Panel flotante (filtros): se centra junto al botón; en el celular baja como hoja (usePopCentro pone is-hoja). */
export const PANEL_FLOTA =
  'fixed z-1200 grid w-75 gap-2.5 rounded-2xl border border-border bg-popover p-3.5 text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95 duration-200 motion-reduce:animate-none [&_.ck-label]:grid [&_.ck-label]:gap-1 [&_.ck-label]:text-xs [&.is-hoja]:inset-x-3 [&.is-hoja]:top-auto [&.is-hoja]:bottom-3 [&.is-hoja]:max-h-4/5 [&.is-hoja]:w-auto [&.is-hoja]:origin-bottom';

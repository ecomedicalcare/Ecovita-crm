/**
 * Clases de Tailwind de la Agenda (plan CSS propio, fase C, ronda C-ag1): cabecera, indicadores, barra de herramientas,
 * marco del calendario y totales. Un solo lugar para que las vistas que vienen (C-ag2) usen las mismas.
 * R7: el acento no pinta texto ni íconos; va en rellenos e indicadores.
 */

/** Indicador de la franja de hoy: la pastilla de cifra del kit (pieza única de cifras, Carlos 9-dic-2026). */
export { PASTILLA as KPI, PASTILLA_CIFRA as KPI_CIFRA, FRANJA_CIFRAS } from '@/kit/Cifras';

/** Grupo de la barra de herramientas, con su rayita separadora (vertical; horizontal si la barra es angosta). */
export const GRUPO =
  'relative flex min-w-0 flex-wrap items-center justify-end gap-x-1.5 gap-y-1 px-3 max-sm:px-1.5 @max-2xl:basis-full @max-2xl:justify-start @max-2xl:px-0.5 @max-2xl:pt-2';
export const SEPARADOR =
  'before:absolute before:inset-y-1.5 before:left-0 before:w-px before:bg-border @max-2xl:before:inset-x-0 @max-2xl:before:top-0 @max-2xl:before:bottom-auto @max-2xl:before:h-px @max-2xl:before:w-auto';

/** Panel flotante (filtros): se centra junto al botón; en el celular baja como hoja (usePopCentro pone is-hoja). */
export const PANEL_FLOTA =
  'fixed z-1200 grid w-75 gap-2.5 rounded-2xl border border-border bg-popover p-3.5 text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95 duration-200 motion-reduce:animate-none [&_.ck-label]:grid [&_.ck-label]:gap-1 [&_.ck-label]:text-xs [&.is-hoja]:inset-x-3 [&.is-hoja]:top-auto [&.is-hoja]:bottom-3 [&.is-hoja]:max-h-4/5 [&.is-hoja]:w-auto [&.is-hoja]:origin-bottom';

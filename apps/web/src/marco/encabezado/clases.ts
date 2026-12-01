/**
 * Clases de Tailwind compartidas por la cabecera (plan CSS propio, fase B2). Un solo lugar para el aspecto de sus
 * botones redondos y de las ventanas que abren, así todos se ven igual.
 * Las clases `crm-header-notif-btn`, `hdr-search-btn`, `theme-toggle`… se conservan solo como ganchos de Personalizar
 * (marco/personalizar/estilos.ts) hasta la fase B4.
 */

/** Botón cuadrado de la cabecera (fijar menú, lupa, campana, Personalizar, hora y clima en el celular). */
export const BOTON_CAB =
  'relative grid size-9.5 shrink-0 cursor-pointer place-items-center rounded-xl border border-border/95 bg-card text-muted-foreground shadow-control transition-colors duration-200 hover:text-primary pointer-coarse:size-10.5 xxs:size-8.5 dark:border-transparent dark:bg-foreground/5 dark:shadow-none dark:hover:bg-primary-claro/15 dark:hover:text-primary-claro hover:border-primary/35 dark:hover:border-transparent [&_svg]:size-4.75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/** Ventana que cuelga de la cabecera (resultados del buscador, notificaciones, hora y clima). */
export const VENTANA_CAB =
  'border border-border bg-popover text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95 slide-in-from-top-1.5 duration-200 motion-reduce:animate-none';

/** Tecla dibujada (Ctrl K, ↑ ↓, Enter, Esc). */
export const TECLA =
  'inline-block min-w-4.5 rounded-sm border border-border bg-muted px-1 text-center font-mono text-xs font-semibold text-muted-foreground dark:bg-foreground/5';

/**
 * Clases que repiten las pantallas de acceso (ronda id-5): una sola vez aquí para que todas se vean igual.
 */
/** Cada formulario (iniciar sesión, solicitar acceso…). */
export const VISTA = 'flex min-w-0 flex-col gap-3.5';
/** Título y subtítulo del formulario. */
export const CABEZA = '[&_h2]:m-0 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-tight lg:[&_h2]:text-2xl [&_p]:mt-1 [&_p]:mb-0 [&_p]:text-sm [&_p]:text-muted-foreground';
/** Enlace de texto con área táctil de 28 px o más (L6 de id-4). */
export const ENLACE = 'inline-block rounded-md py-1 font-bold text-primary hover:underline dark:text-primary-claro';
/** «o» entre dos líneas. */
export const SEPARADOR = "flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border";
/** Letra chica centrada (notas al pie del formulario). */
export const FINO = 'm-0 text-center text-xs text-muted-foreground';
/** Párrafo de las tarjetas. */
export const TEXTO = 'm-0 text-sm leading-relaxed text-muted-foreground';
/** «Volver al inicio de sesión», «Cerrar sesión». */
export const VOLVER = 'inline-flex min-h-11 items-center justify-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-primary dark:hover:text-primary-claro';

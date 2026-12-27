/**
 * Clases de Tailwind del Centro de ayuda y del Centro legal (Parte B · M1, 26-dic-2026): reemplazan soporte.css (prefijo
 * sp-). El acento sigue a Personalizar (text-primary dark:text-primary-claro, bg-primary/…), en claro y oscuro, y todo pasa a varias líneas de
 * 240 a 1440 px sin salirse.
 */

/** Título pequeño de un grupo («Tus módulos», «Resultados para…»). */
export const SUBTITULO = 'm-0 text-xs font-bold tracking-wider text-muted-foreground uppercase';
/** Enlace dentro de un texto. */
export const ENLACE = 'font-semibold text-primary dark:text-primary-claro underline underline-offset-4';
/** Caja del ícono con el tinte del acento. */
export const ICONO_ACENTO = 'grid size-8 flex-none place-items-center rounded-lg bg-primary/12 text-primary dark:text-primary-claro [&_svg]:size-4';
/** Rejilla de tarjetas que se acomoda sola (una columna en el celular). */
export const REJILLA = 'm-0 grid list-none grid-cols-ayuda-mods gap-2 p-0';
/** Tecla de un atajo. */
export const TECLA = 'min-w-7 rounded-md border border-border bg-muted px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-foreground';
/** Texto largo que nunca se sale de su caja. */
export const PARTE = 'min-w-0 wrap-anywhere';

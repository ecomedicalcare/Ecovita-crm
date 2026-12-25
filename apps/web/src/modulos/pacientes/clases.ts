/**
 * Clases que se repiten en Pacientes (Parte B, M1, 25-dic-2026). Lo que no tiene clase de Tailwind directa está en
 * estilos/tokens-pacientes*.css.
 */

/** Tarjeta del panel «Resumen»: la misma receta que las demás tarjetas del panel (plantilla-pagina.css §6). */
export const TARJETA_RESUMEN = 'col-span-1 m-0 flex min-h-0 min-w-0 flex-col gap-1.5 rounded-2xl border border-border/60 bg-card p-4 shadow-suave';

/** Rótulo pequeño en mayúsculas (título de una tarjeta del pulso o de un dato). */
export const ROTULO = 'text-xs font-extrabold tracking-wider text-muted-foreground uppercase';

/** Texto gris en cursiva para «Sin documento», «Sin contacto»… */
export const APAGADO = 'text-xs text-muted-foreground italic';

/** Foco visible de los botones y enlaces propios. */
export const FOCO = 'focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/** Botón de texto con el acento (Quitar selección, Agendar ahora…). */
export const ENLACE = `inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-1 text-xs leading-none font-bold text-primary dark:text-primary-claro hover:underline ${FOCO}`;

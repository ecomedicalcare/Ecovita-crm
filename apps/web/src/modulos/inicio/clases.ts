/**
 * Clases de Tailwind del Dashboard (plan CSS propio, fase C, ronda C-dsh1): cabecera, período y «Ver como».
 * Un solo lugar para que las tandas que vienen (C-dsh2 y C-dsh3) usen las mismas.
 * R7: el acento no pinta texto ni íconos; va en rellenos e indicadores.
 */

/** Cabecera: se desplaza con el contenido en todos los tamaños (Carlos, 30-nov). */
export const CAB = 'relative grid gap-2.5 pt-3 pb-3';

/** Fila de la cabecera (saludo y acciones, o período y rango personalizado). */
export const CAB_FILA = 'flex min-w-0 flex-wrap items-center gap-3';

/** Saludo: el único h1 de la página. */
export const HOLA = 'm-0 text-xl font-extrabold tracking-tight text-balance text-foreground md:text-2xl';

/** Línea de datos bajo el saludo: perfil, lema, fecha y «Actualizado hace…». */
export const META = 'mt-1 mb-0 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground';

/** Chip del perfil: relleno del acento suave y letra de lectura (R7). */
export const PERFIL =
  'inline-flex items-center gap-1 rounded-full bg-primary/12 px-2 py-0.5 font-bold text-foreground [&_svg]:size-3.5';

/** «Ver como»: etiqueta, pestañas y nota. */
export const VER_COMO = 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2';
export const VER_COMO_ETQ = 'inline-flex items-center gap-1 text-xs font-bold text-muted-foreground [&_svg]:size-4';

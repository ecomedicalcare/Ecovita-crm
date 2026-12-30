/**
 * Clases que se repiten en Médicos (Parte B, M1, 25-dic-2026). Lo que no tiene clase de Tailwind directa está en
 * estilos/tokens-medicos.css (md-avatar).
 */

/**
 * Rejilla de cajas de la ficha (Mi día, Perfil): columnas de al menos 20 rem que pasan a una sola en el celular. Las
 * cajas fuera de la pantalla se dibujan al acercarse (bloques-diferidos).
 */
export const REJILLA_CAJAS = 'bloques-diferidos grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3';

/** Lista vertical de renglones (citas, borradores, controles, ausencias). */
export const RENGLONES = 'm-0 grid list-none gap-2 p-0';

/** Un renglón: fondo suave, relleno parejo y lo de adentro en fila. */
export const RENGLON = 'flex min-w-0 flex-wrap items-center gap-2 rounded-md bg-muted/60 p-2';

/** Renglón que es un enlace a otra pantalla (borrador, control, documento por firmar). */
export const RENGLON_ENLACE =
  'flex min-w-0 flex-1 flex-col rounded-md bg-muted/60 p-2 text-foreground no-underline hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/** Texto chico y gris de un renglón, en una línea con «…». */
export const SUB = 'truncate text-xs text-muted-foreground';

/** Hora de una cita: ancho fijo y cifras tabulares, para que las filas queden alineadas. */
export const HORA = 'w-18 flex-none text-sm font-semibold tabular-nums';

/** Rejilla de campos de un formulario (2 columnas en pantallas medianas, 3 en grandes). */
export const CAMPOS = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3';

/** Grupo del formulario con su título (fieldset sin marco). */
export const GRUPO = 'm-0 flex min-w-0 flex-col gap-4 border-0 p-0';
export const LEYENDA = 'mb-2 p-0 text-sm font-semibold text-foreground';

/**
 * Clases que se repiten en Historia clínica (Parte B, M1, 25-dic-2026). Lo que no tiene clase de Tailwind directa está en
 * estilos/tokens-historia.css. Radios del kit: exterior = interior + relleno (ESP-4).
 */

/** Caja gris de un grupo dentro de una pestaña (Lista de problemas, Antecedentes…): 16 px de relleno parejo. */
export const CAJA = 'relative flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-suave p-4';

/** Título de la caja: ícono del acento y texto pequeño en mayúsculas. */
export const TITULO_CAJA = 'm-0 flex flex-wrap items-center gap-2 text-2xs font-extrabold tracking-wider text-muted-foreground uppercase [&>svg]:text-primary dark:[&>svg]:text-primary-claro';

/** «Ninguno», «Sin diagnósticos todavía»… dentro de una caja. */
export const VACIO_CAJA = 'm-0 flex flex-wrap items-center gap-2 text-xs text-muted-foreground';

/** Tarjeta blanca de un elemento dentro de una caja gris (medicamento, documento, cita). */
export const ITEM = 'rounded-lg border border-border bg-card px-3 py-2';

/** Rótulo pequeño en mayúsculas (dato de una cifra, columna de comparar). */
export const ROTULO = 'text-2xs font-extrabold tracking-wider text-muted-foreground uppercase';

/** Texto largo que respeta los saltos de línea que escribió el médico. */
export const PRE = 'm-0 whitespace-pre-wrap wrap-anywhere';

/** Tarjeta de la lista de una pestaña (alergia, vacuna, medicamento) con el color de la pieza en --k. */
export const TARJETA = 'relative flex min-w-0 items-start gap-3 rounded-xl border border-border bg-suave p-4 animable:animate-pac-entra';

/** Ícono en gota con el tinte del color de la pieza (--k). */
export const GOTA = 'hc-gota grid size-10 flex-none place-items-center bg-k/12 text-k';

/** Botón de texto con el acento (Agrégalo en Pacientes, Marcar «sin medicación habitual»…). */
export const ENLACE = 'inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-xs font-extrabold text-primary no-underline hover:underline dark:text-primary-claro focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/** Rejilla de campos de un formulario: dos columnas que bajan a una en el celular. */
export const REJILLA = 'grid grid-cols-1 gap-4 sm:grid-cols-2';
export const REJILLA_3 = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3';

/** Botones de la derecha en el pie de un modal (el texto de ayuda va a la izquierda). */
export const PIE_DER = 'ml-auto flex flex-wrap gap-2';

/** Texto de ayuda pequeño (pie de un modal, debajo de un campo). */
export const AYUDA = 'text-xs text-muted-foreground';

/** Grupo de campos con su título (Contacto de emergencia, Signos vitales…), sin caja dentro de caja. */
export const GRUPO = 'm-0 flex min-w-0 flex-col gap-3 border-0 p-0';
export const TITULO_GRUPO = 'mb-3 flex items-center gap-2 p-0 text-xs font-extrabold tracking-wide text-foreground [&>svg]:text-primary dark:[&>svg]:text-primary-claro';

/** Lista sin viñetas de una caja (problemas, medicación activa, próximas citas). */
export const LISTA = 'm-0 flex list-none flex-col gap-2 p-0';

/** Rótulo en línea antes de un texto («Motivo:», «Plan:»). */
export const ROTULO_LINEA = 'text-2xs font-extrabold tracking-wide text-muted-foreground uppercase';

/** Etiqueta de un campo que no es Campo del kit (buscador con Autocompletar): la misma letra que la de Campo. */
export const ETIQUETA = 'flex items-center gap-1 text-xs font-bold tracking-wide text-foreground';

/** Subtítulo de un grupo dentro de una pestaña («Activos», «Finalizados») con su conteo. */
export const SUBTITULO = 'm-0 flex items-center gap-2 text-sm font-extrabold [&>svg]:size-4 [&>svg]:text-primary dark:[&>svg]:text-primary-claro';

/** Aviso en rojo bajo un campo: el paciente es alérgico a lo que se escribe. */
export const AVISO_ALERGIA = 'flex items-center gap-1.5 text-xs font-bold text-destructive-texto [&>svg]:size-3.5';

/**
 * Clases de Tailwind de Empresas (migración a Tailwind + shadcn, empresas-tw, Carlos 9-dic-2026): tarjeta de empresa,
 * ficha y modales. Un solo lugar para que la lista, la ficha y los modales se vean igual. El acento sale de la paleta
 * de Personalizar (marca); el color propio de cada empresa solo pinta su logo con iniciales.
 */

/** Tarjeta de empresa en la cuadrícula de la lista. */
export const TARJETA =
  'relative flex min-w-0 flex-col gap-3.5 rounded-2xl border border-solid border-border/60 bg-card p-4 shadow-suave transition duration-200 ease-rebote animable:hover:-translate-y-0.5 hover:border-border';
/** Tarjeta elegida en la selección múltiple. */
export const TARJETA_SEL = 'border-marca bg-marca/5';
/** Cuadrícula de tarjetas: una columna en el celular y las que quepan desde 20 rem. */
export const CUADRICULA = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4';
/** Logo de la empresa (imagen o iniciales con su color). */
export const LOGO = 'grid size-13 flex-none place-items-center overflow-hidden rounded-2xl text-base font-extrabold text-white no-underline';
/** Fila de tres cifras dentro de la tarjeta. */
export const CIFRAS = 'grid grid-cols-3 gap-2 rounded-lg border border-dashed border-border bg-muted/50 px-2 py-2.5';
export const CIFRA = 'flex min-w-0 flex-col items-center justify-center gap-0.5 text-center [&>b]:text-xl [&>b]:leading-tight [&>b]:font-extrabold [&>b]:tabular-nums [&>span]:text-2xs [&>span]:font-bold [&>span]:tracking-wider [&>span]:text-muted-foreground [&>span]:uppercase';
/** Línea de contacto (ícono + texto cortado con puntos suspensivos). */
export const LINEA = 'flex min-w-0 items-center gap-2 truncate [&>svg]:flex-none [&>svg]:text-muted-foreground';
/** Pie de la tarjeta con el interruptor y las acciones. */
export const PIE = 'mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-border pt-3 print:hidden';

/** Tarjeta de la ficha (sección con título en versalitas). */
export const SECCION = 'flex min-w-0 flex-col gap-3 rounded-2xl border border-solid border-border/60 bg-card p-4 shadow-suave';
export { TITULO_SECCION as SECCION_TITULO } from '@/kit';
/** Texto para cuando una sección no tiene nada. */
export const VACIO = 'm-0 px-1.5 py-5 text-center text-sm text-muted-foreground';
/** Fila de una lista corta (empleados, plantillas, papelera). */
export const FILA = 'flex min-w-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-foreground no-underline transition-colors hover:bg-marca/8';
/** Iniciales redondas de una persona en las listas cortas. */
export const INICIALES = 'grid size-7.5 flex-none place-items-center rounded-full bg-marca/12 text-2xs font-extrabold text-marca';
/** Caja de una opción en lista (plantillas de correo, papelera). */
export const CAJA = 'flex min-w-0 items-center gap-3 rounded-lg border border-solid border-border px-3 py-2.5';
/** Aviso «Sin correo». */
export const AVISO = 'font-semibold text-aviso-texto';
/** Logo grande de la cabecera de la ficha (imagen o iniciales con el color de la empresa). */
export const LOGO_FICHA = 'relative grid size-19 flex-none place-items-center overflow-hidden rounded-3xl text-2xl font-extrabold text-white shadow-suave max-md:size-17 max-md:text-xl';
/** Botón del logo cuando se puede cambiar. */
export const LOGO_BOTON = 'cursor-pointer overflow-visible border-0 p-0 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-marca';
/** Cámara sobre el logo editable. */
export const LOGO_CAMARA = 'absolute -right-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full border-2 border-solid border-card bg-marca text-white [&>svg]:size-3.5';
/** Formulario de empresa: grupos sin marco, título en versalitas y campos en dos columnas (una en el celular). */
export const GRUPO = 'm-0 min-w-0 border-0 p-0 [&>legend]:pb-2 [&>legend]:text-xs [&>legend]:font-extrabold [&>legend]:tracking-wider [&>legend]:text-muted-foreground [&>legend]:uppercase';
export const CAMPOS = 'grid grid-cols-1 gap-4 sm:grid-cols-2';
/** Mensaje de error del formulario. */
export const ERROR = 'm-0 font-semibold text-destructive-texto';
/** Texto de apoyo con su ícono. */
export const APOYO = 'm-0 flex items-start gap-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';
/** Tono de la insignia del kit para los tonos de siempre (`warn`, `danger`, `viol`…). */
export const TONO: Record<string, 'neutro' | 'ok' | 'aviso' | 'peligro' | 'info'> = { '': 'neutro', neutro: 'neutro', ok: 'ok', warn: 'aviso', aviso: 'aviso', danger: 'peligro', peligro: 'peligro', info: 'info', viol: 'info' };
/** Datos en pares (etiqueta arriba, valor abajo) en dos o tres columnas. */
export const PARES = 'm-0 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 [&_dt]:text-xs [&_dt]:font-semibold [&_dt]:text-muted-foreground [&_dd]:m-0 [&_dd]:font-semibold [&_dd]:wrap-anywhere';
/** Barra de una lista sin búsqueda: filtro a la izquierda, conteo y acciones a la derecha. */
export const BARRA = 'flex flex-wrap items-center gap-2 p-4 max-sm:[&>*]:w-full';

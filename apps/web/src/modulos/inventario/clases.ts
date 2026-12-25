/**
 * Clases que se repiten en Inventario (Parte B, M1, 25-dic-2026). Reemplazan las hojas viejas inventario.css,
 * inventario-2.css y compras/compras.css; las rejillas con columnas propias están en estilos/tokens-inventario.css.
 */

/** Texto chico y gris debajo de un dato. */
export const SUB = 'text-xs text-muted-foreground';

/** Unidad junto a una cantidad (caja, frasco): más chica y gris. */
export const UNI = 'text-xs font-semibold text-muted-foreground';

/** Entrada al inventario (cantidad con «+», total que suma): verde legible en claro y oscuro. */
export const MAS = 'font-bold text-ok-texto';

/** Salida del inventario (cantidad con «−»): ámbar legible en claro y oscuro. */
export const MENOS = 'font-bold text-aviso-texto';

/** Movimiento revertido o reverso: ícono y texto en azul informativo. */
export const REVERSO = 'inline-flex items-center gap-1 text-xs font-bold text-info-texto [&>svg]:size-3.5';

/** Barra de nivel de la existencia (contra el máximo): pista gris y el relleno con el color del estado (--k). */
export const NIVEL = 'mt-1 mb-0.5 block h-1.5 max-w-36 overflow-hidden rounded-full bg-muted [&>i]:block [&>i]:h-full [&>i]:rounded-full [&>i]:bg-k';

/** Título de una sección del kardex o de un formulario: mayúsculas pequeñas con su ícono. */
export const SECCION = 'm-0 mb-2 flex items-center gap-2 text-xs font-bold tracking-wider text-muted-foreground uppercase [&>svg]:size-4';

/** Formulario apilado de un modal: grupos con 16 px entre ellos. */
export const FORM = 'flex min-w-0 flex-col gap-4';

/** Rejilla de campos: una columna en el celular, dos en tableta y cuatro en escritorio. */
export const REJILLA_4 = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4';

/** Rejilla de tres campos. */
export const REJILLA_3 = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3';

/** Rejilla de dos campos. */
export const REJILLA_2 = 'grid grid-cols-1 gap-4 sm:grid-cols-2';

/** Campo que ocupa dos columnas de la rejilla. */
export const ANCHO = 'sm:col-span-2';

/** Campo con un botón al lado (código sugerido, escanear): el campo crece y el botón queda a su altura. */
export const CON_BOTON = 'flex items-end gap-2 [&>*:first-child]:min-w-0 [&>*:first-child]:flex-1';

/** Tabla sencilla dentro de un panel o modal (lotes, almacenes, conteo): renglones con fondo suave. */
export const RENGLON = 'grid items-center gap-2 rounded-lg px-2 py-2 text-sm';

/** Cabecera de esas tablas: mayúsculas pequeñas en gris. */
export const RENGLON_CAB = 'text-2xs font-bold tracking-wider text-muted-foreground uppercase';

/** Tarjeta que se elige (reporte, categoría del catálogo): borde, ícono y texto; elegida con el acento. */
export const ELEGIBLE = 'flex min-w-0 cursor-pointer items-start gap-2 rounded-lg border border-border bg-card p-4 text-left text-inherit transition-colors hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none';

/** La tarjeta elegida: borde del acento y fondo gris (la receta única de «seleccionado»). */
export const ELEGIDA = 'border-primary bg-muted';

/** Pie de un formulario con el total a la izquierda y las acciones a la derecha. */
export const PIE = 'flex w-full flex-wrap items-center gap-2';

/** Acciones a la derecha que pasan de línea si no caben. */
export const ACCIONES = 'ml-auto flex flex-wrap justify-end gap-2';

/** Total grande de un comprobante (pie del modal). */
export const TOTAL = 'mr-auto grid [&>small]:text-xs [&>small]:text-muted-foreground [&>b]:text-lg [&>b]:tabular-nums';

/** Nota de ayuda en gris con su ícono. */
export const NOTA = 'm-0 flex items-start gap-2 rounded-lg bg-muted px-4 py-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';

/** Casilla con título y explicación debajo (conteo ciego, recibir todo). */
export const CASILLA = 'flex cursor-pointer items-start gap-2 [&>input]:mt-0.5 [&>input]:size-5 [&>input]:accent-primary [&_b]:text-sm [&_small]:block [&_small]:text-xs [&_small]:text-muted-foreground';

/** Datos sueltos en rejilla (kardex, orden de compra): rótulo pequeño arriba y el dato debajo. */
export const DATOS = 'grid grid-cols-iv-datos gap-x-4 gap-y-2 [&>div]:grid [&>div]:min-w-0 [&_span]:text-xs [&_span]:text-muted-foreground [&_b]:text-sm [&_b]:font-semibold [&_b]:whitespace-pre-wrap';

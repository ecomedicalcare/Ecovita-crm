/**
 * Clases que se repiten en Ítems (Parte B, M1, 25-dic-2026). Reemplazan las hojas viejas items.css, clasif/clasif.css y
 * masivos/masivos.css; las rejillas con columnas propias y las animaciones están en estilos/tokens-inventario.css.
 */

/** Color de cada tipo de ítem (dato, no acento): servicio violeta, producto ámbar. Va en `--k` o en `CajaIcono color`. */
export const COLOR_TIPO = { servicio: '#7c3aed', producto: '#d97706' } as const;

/** Texto chico y gris debajo de un dato. */
export const SUB = 'text-xs text-muted-foreground';

/** Rótulo en versalitas de un dato (precio, existencia) dentro de una tarjeta. */
export const ROTULO = 'text-2xs font-bold tracking-wider text-muted-foreground uppercase';

/** Título de una sección del panel o del formulario: ícono y texto en negrita. */
export const TITULO_SEC = 'm-0 mb-2 flex items-center gap-2 text-sm font-bold [&>svg]:size-4 [&>svg]:text-muted-foreground';

/** Botón que parece enlace (filtra la lista desde el pulso). */
export const ENLACE = 'cursor-pointer border-0 bg-transparent p-0 font-bold text-primary dark:text-primary-claro underline underline-offset-2 hover:text-primary/80 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none';

/** Nota de ayuda en gris con su ícono. */
export const NOTA = 'm-0 flex items-start gap-2 rounded-lg bg-muted px-4 py-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-primary';

/** Tarjeta clara con borde para una fila de lista (papelera, unidades). */
export const RENGLON = 'flex min-w-0 items-center gap-2 rounded-lg border border-border p-2';

/** Casilla nativa del tamaño táctil del kit. */
export const CASILLA = 'size-5 flex-none cursor-pointer accent-primary';

/** Tarjeta de datos en la ficha (precio, ITBIS, total): fondo suave, rótulo y cifra. */
export const CIFRA = 'grid min-w-0 gap-1 rounded-md bg-muted p-4 [&>b]:tabular-nums';

/** Tarjeta que se elige (tipo de ítem, modo): borde, ícono y texto; elegida con su color (`--k`). */
export const ELEGIBLE = 'flex min-w-0 cursor-pointer items-center gap-4 rounded-md border-2 border-border bg-card p-4 text-left text-inherit transition-colors hover:border-k/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none';

/** La tarjeta elegida: borde y fondo suave con su color. */
export const ELEGIDA = 'border-k bg-k/8';

/** Formulario en línea de la clasificación (categoría, subcategoría, unidad): los campos crecen y pasan de línea. */
export const FORM_LINEA = 'flex flex-wrap items-center gap-2 p-4 [&>*]:min-w-0';

/** Barra de una sección: texto o interruptor a la izquierda y la acción a la derecha. */
export const BARRA = 'flex flex-wrap items-center justify-between gap-2';

/** Caja de un aviso o dato agrupado (nombres repetidos, numeración ITM): fondo suave. */
export const CAJA = 'grid gap-2 rounded-md bg-muted p-4 [&>b]:flex [&>b]:items-center [&>b]:gap-2 [&>b>svg]:size-4 [&_p]:m-0';

/** Acciones de una fila del árbol, a la derecha y que pasan de línea si no caben. */
export const ACC = 'ml-auto inline-flex flex-wrap gap-2';

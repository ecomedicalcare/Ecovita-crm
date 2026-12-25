/**
 * Clases propias de Contabilidad (Parte B, M1, 25-dic-2026); las que comparte con Tesorería, Compras y Gasto Express
 * están en ../tesoreria/clases.ts.
 */

/** Contador gris al lado del título de una tarjeta («3 por revisar»). */
export const CUENTA = 'ml-auto text-xs font-medium text-muted-foreground';

/** Enlace corto con flecha («Arreglar →», «Libro diario →»). */
export const IR = 'inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline hover:underline dark:text-primary-claro [&>svg]:size-4';

/** Sangría de cada nivel del plan de cuentas (clases fijas para que Tailwind las encuentre). */
const SANGRIAS = ['', 'pl-5', 'pl-10', 'pl-15', 'pl-20', 'pl-25', 'pl-30'];
export const sangria = (nivel: number) => SANGRIAS[Math.max(0, Math.min(nivel, SANGRIAS.length - 1))];

/** Renglón de una tabla propia (líneas del asiento, estados financieros): rejilla con línea fina abajo. */
export const RENGLON_TABLA = 'grid items-center gap-4 border-b border-border px-2 py-2 text-sm';

/** Cabecera de esas tablas: mayúsculas pequeñas en gris. */
export const CAB_TABLA = 'text-xs font-extrabold tracking-wide text-muted-foreground uppercase';

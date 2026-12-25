import type { Tono } from '@/components/ecognia/tonos';

/**
 * Clases que se repiten en Contabilidad, Tesorería, Compras y Gasto Express (Parte B, M1, 25-dic-2026). Reemplazan las
 * hojas viejas tesoreria.css, conciliacion.css, compras.css, gastoexpress.css, contabilidad.css, periodos.css y
 * reportes.css; lo que no tiene clase de Tailwind directa está en estilos/tokens-finanzas.css.
 */

/** Tono del kit para el tono que da shared (ESTADO_COMPRA, estados de gastos y asientos): ok, warn, danger, info. */
const TONO: Record<string, Tono> = { ok: 'ok', warn: 'aviso', danger: 'peligro', info: 'info', muted: 'neutro', '': 'neutro' };
export const tono = (t?: string | null): Tono => TONO[t ?? ''] ?? 'neutro';

/** Título de una tarjeta o sección: ícono con el acento y texto de 16 px. */
export const TITULO = 'm-0 flex items-center gap-2 text-base font-semibold [&>svg]:text-primary';

/** Texto chico y gris debajo de un dato. */
export const SUB = 'text-xs text-muted-foreground';

/** Cifra o fecha mala (vencida, negativa): rojo legible en claro y oscuro. */
export const MAL = 'text-xs text-destructive-texto';

/** Rejilla de un formulario: una columna en el celular, dos en tableta y cuatro en escritorio. */
export const REJILLA = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4';

/** Campo que ocupa dos columnas de la rejilla. */
export const ANCHO = 'sm:col-span-2';

/** Lista sencilla de renglones con borde (pagos, cuentas, reglas). */
export const RENGLONES = 'm-0 grid list-none gap-2 p-0';

/** Renglón de esas listas: el dato a la izquierda y la acción a la derecha. */
export const RENGLON = 'flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-4 py-2';

/** Dato con su rótulo arriba (cabecera de un detalle): rótulo en mayúsculas pequeñas. */
export const DATO = 'grid min-w-0 gap-1 [&>small]:text-xs [&>small]:font-bold [&>small]:tracking-wide [&>small]:text-muted-foreground [&>small]:uppercase [&>span]:truncate [&>span]:text-xs [&>span]:text-muted-foreground';

/** Cuatro datos en fila que bajan a dos y a uno en pantallas chicas. */
export const DATOS = 'grid grid-cols-1 gap-4 xs:grid-cols-2 md:grid-cols-4';

/** Desglose de montos (total, retenciones, saldo): cada renglón con el valor a la derecha. */
export const DESGLOSE = 'm-0 ml-auto grid w-full max-w-lg list-none gap-1 p-0 text-sm [&>li]:flex [&>li]:justify-between [&>li]:gap-4 [&>li]:py-1 [&_b]:whitespace-nowrap [&_b]:tabular-nums';

/** Cajas de resumen debajo de un formulario (total, retenido, a pagar). */
export const CAJA_RESUMEN = 'grid gap-1 rounded-lg border border-border px-4 py-2 [&>small]:text-xs [&>small]:text-muted-foreground [&>b]:text-base [&>b]:tabular-nums';

/** La caja destacada del resumen (lo que se paga): borde y fondo con el acento. */
export const CAJA_ACENTO = 'border-primary bg-primary/7 [&>b]:text-primary dark:[&>b]:text-primary-claro';

/** Bloque plegable «Más datos» (details) con su resumen: borde, relleno y el ícono con el acento. */
export const PLEGABLE = 'rounded-lg border border-border px-4 open:pb-4 [&>summary]:flex [&>summary]:cursor-pointer [&>summary]:list-none [&>summary]:items-center [&>summary]:gap-2 [&>summary]:py-2 [&>summary]:text-sm [&>summary]:font-bold [&>summary_svg]:text-primary [&>summary::-webkit-details-marker]:hidden';

/** Pie de acciones de un formulario o modal: a la derecha y pasa de línea si no cabe. */
export const ACCIONES = 'ml-auto flex flex-wrap justify-end gap-2';

/** Nota de ayuda al pie de una sección: ícono y texto gris. */
export const NOTA = 'm-0 flex items-start gap-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';

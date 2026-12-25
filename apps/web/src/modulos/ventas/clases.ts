import type { Tono } from '@/components/ecognia/tonos';

/**
 * Clases y tonos que se repiten en Ventas, POS y Caja (Parte B, M1, 25-dic-2026). Reemplazan las hojas viejas
 * ventas.css, ecf.css, caja/caja.css, pos.css y offline.css; lo que no tiene clase de Tailwind directa está en
 * estilos/tokens-ventas.css.
 */

/** Tono del kit para el tono que da shared (estadoVenta, e-CF): info, warn, danger, ok. */
export const TONO: Record<string, Tono> = { ok: 'ok', warn: 'aviso', danger: 'peligro', info: 'info', '': 'neutro' };
export const tono = (t?: string | null): Tono => TONO[t ?? ''] ?? 'neutro';

/** Título de una tarjeta del documento (Cliente, Detalle, Cobros…): ícono con el acento y texto de 16 px. */
export const TITULO = 'm-0 flex items-center gap-2 text-base font-semibold [&>svg]:text-primary';

/** Lista de pares dato/valor alineados (totales, cuadre de la caja): el valor a la derecha y con cifras tabulares. */
export const PARES = 'm-0 grid grid-cols-vt-par gap-x-4 gap-y-2 text-sm [&_dt]:text-muted-foreground [&_dd]:m-0 [&_dd]:text-right [&_dd]:tabular-nums';

/** Renglón de una lista sencilla (cobros, envíos, notas): separado por una línea fina. */
export const RENGLON = 'flex min-w-0 flex-wrap items-center gap-2 border-b border-border py-2 last:border-b-0';

/** Texto chico y gris debajo de un dato. */
export const SUB = 'text-xs text-muted-foreground';

/** Cifras de dinero: ancho fijo para que las columnas no bailen. */
export const MONTO = 'tabular-nums';

/** Renglón que lleva a otra pantalla (nota de crédito, cita): se marca al pasar y con el teclado. */
export const RENGLON_ENLACE = 'gap-4 rounded-md text-foreground no-underline hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/** Enlace dentro de un texto (la factura que modifica una nota de crédito). */
export const ENLACE = 'font-bold text-primary no-underline hover:underline dark:text-primary-claro';

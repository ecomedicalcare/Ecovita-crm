import type { Tono as TonoShared } from '@ecovita/shared';
import type { Tono } from '@/components/ecognia/tonos';

/**
 * Clases repetidas del formulario de evaluación (Parte B, M1, 25-dic-2026; R1–R14). Las rejillas miran el ancho de la
 * sección (`@container` en `Seccion`), no el de la pantalla: con el índice al lado hay menos sitio.
 */
/** Del tono de los cálculos (shared) al de las piezas del kit. */
export const TONO: Record<TonoShared, Tono> = { ok: 'ok', warn: 'aviso', danger: 'peligro', info: 'info' };

export const REJA2 = 'grid min-w-0 grid-cols-1 gap-4 @xl:grid-cols-2';
export const REJA3 = 'grid min-w-0 grid-cols-1 gap-4 @md:grid-cols-2 @3xl:grid-cols-3';
export const REJA4 = 'grid min-w-0 grid-cols-1 gap-4 @md:grid-cols-2 @3xl:grid-cols-4';
/** Cifras cortas con su unidad: de dos en dos ya en el celular. */
export const REJA_CIFRAS = 'grid min-w-0 grid-cols-1 gap-4 @3xs:grid-cols-2 @3xl:grid-cols-4';
/** Ancho completo dentro de una rejilla. */
export const ENTERA = 'col-span-full';
/** Opciones elegibles con texto largo: una columna, dos cuando caben. */
export const OPCIONES = 'grid-cols-1 @xl:grid-cols-2';
/** Renglón de una lista con divisor (antecedentes, vacunas): texto a la izquierda y sus botones a la derecha. */
export const RENGLONES = 'grid min-w-0 grid-cols-1 gap-x-8 @4xl:grid-cols-2';
export const RENGLON = 'grid min-w-0 grid-cols-1 content-start gap-2 border-b border-border py-2';
export const RENGLON_FILA = 'flex min-w-0 flex-wrap items-center justify-between gap-2';
export const RENGLON_T = 'min-w-0 flex-1 basis-28 text-sm font-medium break-words';
/** Lista de filas suaves (hallazgos, archivos, puestos). */
export const LISTA = 'm-0 grid min-w-0 list-none grid-cols-1 gap-2 p-0';
/** Grupo de campos que se repite (un puesto, una cirugía, una alergia). */
export const FICHA = 'grid min-w-0 grid-cols-1 gap-4 rounded-md bg-muted p-4';
/** Solo lectura: lo registrado se lee completo, sin el gris de «deshabilitado». */
export const LEER = 'disabled:cursor-default disabled:opacity-100';
export const LEER_LISTA = '[&_button]:disabled:opacity-100 [&_button]:disabled:cursor-default';
export const AYUDA = 'm-0 text-sm text-muted-foreground';
export const AREA = 'min-h-16';

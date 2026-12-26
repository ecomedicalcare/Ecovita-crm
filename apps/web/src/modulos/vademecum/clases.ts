/**
 * Clases que se repiten en el Vademécum (Parte B, M1 de Documentos clínicos, 26-dic-2026). Reemplazan vademecum.css y
 * vademecum-2.css. El color de la fila o de la categoría llega en --k (ver `conK`).
 */
import type { CSSProperties } from 'react';

export const conK = (c: string) => ({ ['--k' as string]: c }) as CSSProperties;

/** Texto chico y gris debajo de un dato. */
export const SUB = 'text-xs text-muted-foreground';

/** Concentración junto al nombre: más chica y gris. */
export const CONC = 'text-sm font-semibold text-muted-foreground';

/** Ícono de la forma farmacéutica en su caja del color de la fila. */
export const CAJA_ICONO = 'grid size-9 flex-none place-items-center rounded-md bg-k/12 text-k [&>svg]:size-4';

/** Título de sección de la ficha: mayúsculas pequeñas con su ícono en el acento. */
export const TITULO = 'm-0 flex items-center gap-2 text-xs font-bold tracking-wider text-muted-foreground uppercase [&>svg]:size-4 [&>svg]:text-primary';

/** Dato con su rótulo en una caja suave (ficha y uso). */
export const DATO = 'grid min-w-0 rounded-md bg-muted p-2 [&>span]:text-xs [&>span]:text-muted-foreground [&>b]:text-sm [&>b]:wrap-anywhere';

/** Rejilla de campos de un formulario: una columna en el celular. */
export const REJILLA = 'grid grid-cols-1 gap-4 md:grid-cols-2';

/** Línea de la posología sugerida con la chispa verde. */
export const POSOLOGIA = 'inline-flex items-start gap-1 text-sm [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none [&>svg]:text-ok-texto';

/** Bloque clínico con borde de color a la izquierda (indicaciones, contraindicaciones, reacciones). */
export const CLINICO = 'flex flex-col gap-2 rounded-lg border-l-3 border-k bg-k/6 p-4 [&_h4>svg]:text-k';

/** Colores semánticos de la ficha y de la importación. */
export const COLOR = { ok: '#059669', peligro: '#dc2626', aviso: '#d97706', info: '#2563eb', libre: '#0d9488', gris: '#64748b' } as const;

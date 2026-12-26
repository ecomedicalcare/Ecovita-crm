/**
 * Clases que se repiten en Plantillas (Parte B, Documentos clínicos, 26-dic-2026). Reemplazan las hojas viejas
 * plantillas.css, plantillas-2.css y plantillas-3.css; lo que no tiene clase directa está en estilos/tokens-plantillas.css.
 */
import type { CSSProperties } from 'react';

/** Pone el color de un tipo o canal en --k para pintar con bg-k, text-k y border-k. */
export const conK = (c: string) => ({ ['--k' as string]: c }) as CSSProperties;

/** Una sección de la página: cabecera y bloques, 16 px entre ellos. */
export const SEC = 'flex min-w-0 flex-col gap-4';
/** Cabecera de la sección: título y explicación. */
export const SEC_CAB = 'flex flex-col gap-2 [&_h2]:m-0 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-balance [&_p]:m-0 [&_p]:max-w-5xl [&_p]:text-sm [&_p]:text-muted-foreground [&_p]:text-pretty';
/** Editor a la izquierda y vista previa a la derecha; en angosto, uno debajo del otro. */
export const DOS = 'grid min-w-0 items-start gap-4 lg:grid-cols-2';
/** Columna de bloques. */
export const COLUMNA = 'flex min-w-0 flex-col gap-4';
/** Bloque (tarjeta) del editor con su título. */
export const BLOQUE = 'flex min-w-0 flex-col gap-4 p-4 [&_h3]:m-0 [&_h3]:flex [&_h3]:items-center [&_h3]:gap-2 [&_h3]:text-sm [&_h3]:font-semibold [&_h3_svg]:size-4 [&_h3_svg]:text-primary';
/** Pista gris con su ícono. */
export const PISTA = 'm-0 flex items-center gap-2 text-xs text-muted-foreground text-pretty [&>svg]:size-4 [&>svg]:flex-none';
/** Nota al lado de una etiqueta. */
export const NOTA = 'ml-1 font-medium normal-case not-italic tracking-normal text-muted-foreground';
/** Aviso en ámbar con su ícono. */
export const AVISO = 'mt-1 flex items-center gap-2 text-xs font-semibold text-aviso-texto [&>svg]:size-4';
/** Fila de campos que se envuelve. */
export const FILA = 'flex flex-wrap gap-4 *:min-w-0';
/** Vista previa a la derecha, fija al bajar en escritorio. */
export const PREVIA = 'flex min-w-0 flex-col gap-2 lg:sticky lg:top-24';
/** Título de la vista previa. */
export const PREVIA_TIT = 'flex items-center gap-2 text-xs font-bold tracking-wide text-muted-foreground uppercase [&>svg]:size-4 [&_small]:ml-auto [&_small]:font-medium [&_small]:tracking-normal [&_small]:normal-case';
/** Botones para insertar una variable donde está el cursor. */
export const VARS = 'flex flex-wrap items-center gap-2 text-xs text-muted-foreground [&>button[title]]:min-h-8 [&>button[title]]:cursor-pointer [&>button[title]]:rounded-sm [&>button[title]]:border [&>button[title]]:border-dashed [&>button[title]]:border-primary/45 [&>button[title]]:bg-primary/6 [&>button[title]]:px-2 [&>button[title]]:font-mono [&>button[title]]:text-xs [&>button[title]]:font-semibold [&>button[title]]:text-foreground pointer-coarse:[&>button[title]]:min-h-12';
/** Lista de reglas con interruptor. */
export const REGLAS = 'flex flex-col gap-2';

/** Colores de los canales de envío (los de cada aplicación). */
export const CANAL_COLOR = { email: '#2563eb', whatsapp: '#16a34a', sms: '#7c3aed' } as const;

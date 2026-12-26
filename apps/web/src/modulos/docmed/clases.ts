/**
 * Clases que se repiten en Recetas y Órdenes (Parte B, M1 de Documentos clínicos, 26-dic-2026). Reemplazan las hojas
 * viejas docmed.css, envio/envio.css y visor/visor.css; lo que no tiene clase directa está en estilos/tokens-docmed.css.
 * El color del tipo de documento llega en --k (ver `conK`).
 */
import type { CSSProperties } from 'react';

/** Pone el color de un tipo de documento en --k para pintar con bg-k, text-k y border-k. */
export const conK = (c: string) => ({ ['--k' as string]: c }) as CSSProperties;

/** Símbolo del documento (Tx, Rp…): letra de imprenta en cursiva sobre el color del tipo, suave. */
export const SIMBOLO = 'grid size-10 flex-none place-items-center rounded-lg bg-k/12 px-1 font-receta text-lg leading-none font-extrabold text-k italic';

/** El mismo símbolo en tamaño de fila. */
export const SIMBOLO_MINI = 'grid size-8 flex-none place-items-center rounded-md bg-k/12 font-receta text-sm leading-none font-extrabold text-k italic';

/** El símbolo lleno (visor y envío): letra blanca sobre el color del tipo. */
export const SIMBOLO_LLENO = 'grid size-8 flex-none place-items-center rounded-md bg-k font-receta text-sm font-extrabold text-white italic';

/** Iniciales del paciente o del médico en un círculo con el acento. */
export const INICIALES = 'grid size-8 flex-none place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground';


/** Texto chico y gris debajo de un dato. */
export const SUB = 'text-xs text-muted-foreground';

/** Ícono de medicamento controlado: rojo, del alto de la línea. */
export const CONTROLADO = 'mr-1 inline size-3.5 -translate-y-px align-middle text-destructive';

/** Aviso en una caja suave con su ícono (tutor, bloqueo, nota del envío). */
export const AVISO = 'm-0 flex items-start gap-2 rounded-md p-2 text-sm leading-snug [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';

/** Lista sin viñetas apilada de 8 px. */
export const PILA = 'm-0 grid list-none gap-2 p-0';

/** Color de las iniciales del paciente según el sexo (como en el expediente). */
export const SEXO: Record<string, string> = { F: '#db2777', M: '#2563eb' };

/** Vigencia de un documento: clave, nombre y color (lista, pulso y anillo). */
export const VIGENCIA = [['vigentes', 'Vigentes', '#0d9488'], ['pronto', 'Vencen en 5 días o menos', '#d97706'], ['vencidas', 'Vencidas', '#94a3b8'],
  ['anuladas', 'Anuladas', '#dc2626']] as const;

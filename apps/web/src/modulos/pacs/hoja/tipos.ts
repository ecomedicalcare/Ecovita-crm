/**
 * Cómo la IA y las plantillas leen o reemplazan una sección de la hoja (antes era la referencia de cada editor Quill).
 * `foco` lleva el cursor al comienzo de la sección.
 */
export interface SeccionRef { html: () => string; cargar: (h: string) => void; foco: () => void }
/** «informe»: se llenan los campos. «plantilla»: se arman (tipo, opciones, unidades, rango…), inf-3. */
export type ModoHoja = 'informe' | 'plantilla';

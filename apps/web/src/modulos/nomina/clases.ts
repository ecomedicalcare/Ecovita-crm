/** Clases repetidas de Nómina (R1–R14): las mismas que el título de sección y el texto de apoyo de Empresas. */
// Título de cada bloque (parámetros, escala, tamaño de la empresa): pequeño, en mayúsculas y apagado.
export const TITULO = 'm-0 flex items-center gap-2 text-xs font-extrabold tracking-wider text-muted-foreground uppercase [&>svg]:size-4';
// Bloque sin tabla (tamaño de la empresa): la tarjeta del kit (sigue el vidrio de Personalizar) con su relleno.
export const BLOQUE = 'ck-card flex min-w-0 flex-col gap-2 p-4';
// Texto de apoyo.
export const APOYO = 'm-0 text-sm text-muted-foreground';
// Iniciales del empleado y rejilla de campos de los formularios: las mismas de Empresas (una sola definición).
export { CAMPOS, INICIALES } from '../empresas/clases';

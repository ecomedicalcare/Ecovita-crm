/** Clases repetidas de Nómina (R1–R14): las mismas que el título de sección y el texto de apoyo de Empresas. */
// Título de cada bloque (parámetros, escala, tamaño de la empresa): pequeño, en mayúsculas y apagado.
export { TITULO_SECCION as TITULO } from '@/kit';
// Bloque sin tabla (tamaño de la empresa): la tarjeta del kit (sigue el vidrio de Personalizar) con su relleno.
// hon-4c2b (ESP-hon4c2-002, regla T2): 24 px de relleno; 16 en el celular.
export const BLOQUE = 'ck-card flex min-w-0 flex-col gap-2 p-6 max-sm:p-4';
// Texto de apoyo.
export const APOYO = 'm-0 text-sm text-muted-foreground';
// Iniciales del empleado y rejilla de campos de los formularios: las mismas de Empresas (una sola definición).
export { CAMPOS, INICIALES } from '../empresas/clases';

/** Versiones del centro legal. Aparte de los textos (legal.ts): el marco solo necesita la versión y así los textos no viajan en la carga inicial. */
export const LEGAL_VERSION = '2027.01.1';
export const LEGAL_VIGENTE = '2027-01-01';
/**
 * Versión de cada texto que el usuario acepta o ve al entrar (migración 080). Subir TERMINOS_VERSION obliga a todos a
 * aceptar otra vez antes de seguir; subir COOKIES_VERSION vuelve a mostrar el aviso informativo una vez.
 */
export const TERMINOS_VERSION = '2026.11';
export const COOKIES_VERSION = '2026.11';
export interface EstadoLegal { terminos: { version: string; aceptado: boolean }; cookies: { version: string; visto: boolean } }

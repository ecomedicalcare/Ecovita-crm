/** Funciones puras del acceso (sin base ni red), para poder probarlas solas. Seguridad S6 y S7 (8-dic-2026). */

/** El usuario tal como se compara: NFKC, sin caracteres invisibles ni espacios al borde (S7). «ｊｕａｎ» = «juan». */
export const normalizarUsuario = (u: string) => u.normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').trim();

/** «Chrome en Windows»: sistema y navegador, sin versión (S6). */
export function resumenAgente(ua: string): string {
  const so = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/i.test(ua) ? 'macOS' : /CrOS/i.test(ua) ? 'ChromeOS' : /Linux/i.test(ua) ? 'Linux' : 'otro sistema';
  const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'otro navegador';
  return `${nav} en ${so}`;
}

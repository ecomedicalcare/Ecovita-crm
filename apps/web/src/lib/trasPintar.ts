/**
 * Corre `fn` justo después de que el navegador pinte el cuadro actual (plan de rendimiento, 8-dic-2026).
 * Para las mediciones de adorno al montar (la pastilla de las pestañas, la rayita del menú, la cabecera pegada): si se
 * leen antes de pintar, cada una obliga a recalcular los estilos de toda la página y retrasa que se vea el título.
 * Devuelve con qué cancelarla.
 */
export function trasPintar(fn: () => void): () => void {
  let t = 0;
  const raf = requestAnimationFrame(() => { t = window.setTimeout(fn, 0); });
  return () => { cancelAnimationFrame(raf); window.clearTimeout(t); };
}

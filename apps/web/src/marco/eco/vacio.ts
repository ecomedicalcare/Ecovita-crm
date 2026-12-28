import type { MouseEvent } from 'react';

const CONTROLES = 'button, a, input, textarea, select, label, summary, [role="button"], [contenteditable]';
/** Entre dos renglones o dos filas de una lista sigue siendo contenido, no un vacío. */
const CONTENIDO = 'p, h1, h2, h3, h4, ul, ol, [data-eco-dicho]';
/** El toque cayó en la caja que ocupa lo que `n` tiene dentro, no en lo que le sobra a los lados. */
function sobre(n: Element | null, e: MouseEvent) {
  if (!n) return false;
  const r = document.createRange();
  r.selectNodeContents(n);
  const c = r.getBoundingClientRect();
  return e.clientX >= c.left && e.clientX <= c.right && e.clientY >= c.top && e.clientY <= c.bottom;
}
/**
 * eco-17 (Carlos, 28-dic-2026) · ¿Se tocó un espacio vacío de `raiz`, donde no hay datos ni controles? Una tarjeta (con fondo o borde)
 * y un texto no son un vacío; tampoco si se estaba seleccionando texto.
 */
export function enVacio(e: MouseEvent, raiz: HTMLElement | null): boolean {
  const t = e.target;
  if (!raiz || !(t instanceof Element) || !raiz.contains(t) || t.closest(CONTROLES) || sobre(t.closest(CONTENIDO), e) || getSelection()?.isCollapsed === false) return false;
  if ([...t.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) return false;
  for (let n: Element | null = t; n && n !== raiz; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderLeftWidth) > 0) return false;
  }
  return true;
}

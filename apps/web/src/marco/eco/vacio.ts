import type { MouseEvent } from 'react';

const CONTROLES = 'button, a, input, textarea, select, label, summary, [role="button"], [contenteditable]';
/**
 * eco-17 (Carlos, 28-dic-2026) · ¿Se tocó un espacio vacío de `raiz`, donde no hay datos ni controles? Una tarjeta (con fondo o borde)
 * y un texto no son un vacío; tampoco si se estaba seleccionando texto.
 */
export function enVacio(e: MouseEvent, raiz: HTMLElement | null): boolean {
  const t = e.target;
  if (!raiz || !(t instanceof Element) || !raiz.contains(t) || t.closest(CONTROLES) || getSelection()?.isCollapsed === false) return false;
  if ([...t.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) return false;
  for (let n: Element | null = t; n && n !== raiz; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderLeftWidth) > 0) return false;
  }
  return true;
}

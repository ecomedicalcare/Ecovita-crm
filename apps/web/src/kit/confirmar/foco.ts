/**
 * Al cerrar la confirmación el foco vuelve a quien lo tenía, pero solo si nadie lo tomó en los 320 ms de la salida:
 * si el usuario ya pasó a otro campo (p. ej. un editor), devolverlo le robaría las teclas que está escribiendo.
 */
export function debeDevolverFoco(activo: Element | null, caja: Node, cuerpo: Element | null): boolean {
  return !activo || activo === cuerpo || caja.contains(activo);
}

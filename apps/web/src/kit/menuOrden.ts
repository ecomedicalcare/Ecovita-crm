/** Opciones del menú ⋯ (kit/Menu.tsx) y su orden, sin React, para probarlas sin navegador. */
export type ItemMenu =
  | '-'
  | null
  | false
  | undefined
  | { txt: string; ico?: string; fn?: () => void; href?: string; target?: string; danger?: boolean; actual?: boolean };
// actual (NAV-010, 30-dic-2026): la página abierta, marcada con aria-current y en negrita
type Item = Exclude<ItemMenu, null | false | undefined | '-'>;
export type FilaMenu = Item | '-';

/** Las opciones peligrosas van al final, separadas por una línea; sin líneas sobrantes al principio, al final ni dobles. */
export function ordenar(items: ItemMenu[]): FilaMenu[] {
  const filas = items.filter(Boolean) as FilaMenu[];
  const peligro = filas.filter((x): x is Item => x !== '-' && !!x.danger);
  const resto = peligro.length ? filas.filter((x) => x === '-' || !x.danger) : filas;
  const todo = peligro.length ? [...resto, '-' as const, ...peligro] : resto;
  return todo.filter((x, i, xs) => x !== '-' || (i > 0 && i < xs.length - 1 && xs[i - 1] !== '-'));
}

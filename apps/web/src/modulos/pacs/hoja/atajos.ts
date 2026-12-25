import { Extension } from '@tiptap/react';
import { consultaBarra, type SeccionInforme } from '@ecovita/shared';
import type { Editor } from '@tiptap/react';

/**
 * inf-4 · frases «/». Mientras el menú está abierto, las flechas, Enter, Tab y Esc son suyas (el menú deja aquí su
 * manejador); si no, siguen su camino (Tab va al campo siguiente). Va con prioridad alta para ganarle a la lista y a Tab.
 */
export const AtajoFrases = Extension.create({
  name: 'frases',
  priority: 1000,
  addStorage: () => ({ teclas: null as ((k: string) => boolean) | null }),
  addKeyboardShortcuts() {
    const t = (k: string) => () => this.storage.teclas?.(k) ?? false;
    return { ArrowDown: t('abajo'), ArrowUp: t('arriba'), Enter: t('elegir'), Tab: t('elegir'), Escape: t('salir') };
  },
});

/** Dónde se está escribiendo un atajo: desde la «/» hasta el cursor, lo buscado y la sección del cursor. */
export function atajoEnCursor(ed: Editor): { desde: number; hasta: number; consulta: string; seccion: SeccionInforme | null } | null {
  const { selection, doc } = ed.state;
  if (!selection.empty || !ed.isEditable) return null;
  const $p = selection.$from;
  if (!$p.parent.isTextblock) return null;
  const antes = $p.parent.textBetween(0, $p.parentOffset, undefined, '\ufffc');
  const consulta = consultaBarra(antes);
  if (consulta == null) return null;
  let seccion: SeccionInforme | null = null;
  doc.forEach((n, pos) => { if (n.type.name === 'tituloSeccion' && pos < $p.pos) seccion = n.attrs.seccion as SeccionInforme; });
  return { desde: $p.pos - consulta.length - 1, hasta: $p.pos, consulta, seccion };
}

declare module '@tiptap/core' {
  interface Storage { frases: { teclas: ((k: string) => boolean) | null } }
}

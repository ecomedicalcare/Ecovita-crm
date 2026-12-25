import { Mark, mergeAttributes, type Editor } from '@tiptap/react';
import type { Mark as PMMark } from '@tiptap/pm/model';
import type { CampoPacs } from '@ecovita/shared';

/**
 * inf-2 (plan §A2): lo que hace cada botón de la barra que no trae TipTap: subíndice y superíndice, mayúsculas y
 * minúsculas, A+ / A−, sangría, interlineado, espaciado, borrar y copiar formato, contar palabras y campos rápidos.
 */
const exclusiva = (name: string, tag: string, otra: string) => Mark.create({
  name, excludes: otra, parseHTML: () => [{ tag }], renderHTML: ({ HTMLAttributes }) => [tag, mergeAttributes(HTMLAttributes), 0],
});
export const Subindice = exclusiva('subindice', 'sub', 'superindice');
export const Superindice = exclusiva('superindice', 'sup', 'subindice');

export const TAMANOS = ['8pt', '9pt', '10pt', '10.5pt', '11pt', '12pt', '13pt', '14pt', '16pt', '18pt', '20pt', '24pt'];
export const TAMANO_BASE = '11pt';

/** A+ / A−: pasa al tamaño siguiente o anterior de la lista (desde el de la selección o el de la hoja). */
export function cambiarTamano(ed: Editor, paso: 1 | -1) {
  const actual = String(ed.getAttributes('textStyle').fontSize ?? TAMANO_BASE);
  const i = TAMANOS.indexOf(actual), sig = TAMANOS[Math.min(TAMANOS.length - 1, Math.max(0, (i < 0 ? TAMANOS.indexOf(TAMANO_BASE) : i) + paso))];
  if (sig) ed.chain().focus().setFontSize(sig).run();
}

export type Caso = 'oracion' | 'minusculas' | 'mayusculas' | 'palabras' | 'alternar';
const CASOS: Record<Caso, (t: string, inicio: boolean) => string> = {
  minusculas: (t) => t.toLocaleLowerCase('es'),
  mayusculas: (t) => t.toLocaleUpperCase('es'),
  palabras: (t) => t.toLocaleLowerCase('es').replace(/(^|[\s(«"¿¡-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toLocaleUpperCase('es')),
  alternar: (t) => [...t].map((c) => (c === c.toLocaleUpperCase('es') ? c.toLocaleLowerCase('es') : c.toLocaleUpperCase('es'))).join(''),
  oracion: (t, inicio) => { const m = t.toLocaleLowerCase('es'); return (inicio ? m.replace(/^(\s*)(\p{L})/u, (_x, a: string, b: string) => a + b.toLocaleUpperCase('es')) : m).replace(/([.!?]\s+)(\p{L})/gu, (_x, a: string, b: string) => a + b.toLocaleUpperCase('es')); },
};
export const ORDEN_CASOS: Caso[] = ['oracion', 'minusculas', 'mayusculas', 'palabras', 'alternar'];

/** Cambia mayúsculas y minúsculas de lo elegido sin perder el formato (negrita, color…) ni los campos. */
export function cambiarCaso(ed: Editor, caso: Caso) {
  const { from, to } = ed.state.selection; if (from === to) return;
  const tr = ed.state.tr, cambios: { a: number; b: number; t: string; m: readonly PMMark[] }[] = [];
  let primero = true;
  ed.state.doc.nodesBetween(from, to, (n, pos) => {
    if (!n.isText || !n.text) return;
    const a = Math.max(from, pos), b = Math.min(to, pos + n.text.length), t = n.text.slice(a - pos, b - pos);
    cambios.push({ a, b, t: CASOS[caso](t, primero), m: n.marks }); primero = false;
  });
  for (const c of cambios.reverse()) tr.replaceWith(c.a, c.b, ed.state.schema.text(c.t, c.m));
  ed.view.dispatch(tr); ed.commands.focus();
}

/** Recorre de nuevo el caso con Shift+F3, como Word. */
export const siguienteCaso = (c: Caso) => ORDEN_CASOS[(ORDEN_CASOS.indexOf(c) + 1) % ORDEN_CASOS.length] as Caso;

/** Sangría de los párrafos elegidos (0 a 8 pasos de 8 mm). */
export function sangria(ed: Editor, paso: 1 | -1) {
  const { from, to } = ed.state.selection, tr = ed.state.tr;
  ed.state.doc.nodesBetween(from, to, (n, pos) => {
    if (n.type.name !== 'paragraph') return;
    tr.setNodeMarkup(pos, undefined, { ...n.attrs, sangria: Math.min(8, Math.max(0, Number(n.attrs.sangria ?? 0) + paso)) });
  });
  ed.view.dispatch(tr); ed.commands.focus();
}

/** Borrar formato: quita marcas y deja el párrafo como el de la hoja (sin alineación, interlineado ni espacios). */
export const borrarFormato = (ed: Editor) =>
  ed.chain().focus().unsetAllMarks().updateAttributes('paragraph', { interlineado: null, antes: null, despues: null, sangria: 0, textAlign: null }).run();

/** Copiar formato: guarda las marcas de donde está el cursor y se las pone a la próxima selección. */
export function copiarFormato(ed: Editor, fija: boolean, alTerminar: () => void) {
  const marcas = ed.state.selection.$from.marks().map((m) => ({ type: m.type.name, attrs: m.attrs }));
  const p = ed.state.selection.$from.parent.attrs;
  const aplicar = () => {
    if (ed.state.selection.empty) return;
    let c = ed.chain().unsetAllMarks();
    for (const m of marcas) c = c.setMark(m.type, m.attrs);
    c.updateAttributes('paragraph', { interlineado: p.interlineado ?? null, antes: p.antes ?? null, despues: p.despues ?? null, textAlign: p.textAlign ?? null }).run();
    if (!fija) terminar();
  };
  const terminar = () => { ed.off('selectionUpdate', aplicar); alTerminar(); };
  ed.on('selectionUpdate', aplicar);
  return terminar;
}

export function contarPalabras(ed: Editor) {
  const t = ed.state.doc.textBetween(0, ed.state.doc.content.size, ' ', ' ').trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Campos rápidos de la barra (el constructor completo llega con las plantillas, inf-3). */
export const CAMPOS_RAPIDOS: { txt: string; campo: () => CampoPacs }[] = [
  { txt: 'Número en cm (o mm)', campo: () => ({ id: id(), t: 'numero', u: ['cm', 'mm'], un: 'cm', v: null }) },
  { txt: 'Número en mm (o cm)', campo: () => ({ id: id(), t: 'numero', u: ['mm', 'cm'], un: 'mm', v: null }) },
  { txt: 'Medida 3D con volumen', campo: () => ({ id: id(), t: 'medida3d', u: ['cm', 'mm'], un: 'cm', v: [null, null, null], vol: true }) },
  { txt: 'Texto corto', campo: () => ({ id: id(), t: 'texto', max: 80, v: null }) },
];
/** El id final lo pone la barra (idCampo, sin repetir en la hoja). */
function id() { return 'c'; }

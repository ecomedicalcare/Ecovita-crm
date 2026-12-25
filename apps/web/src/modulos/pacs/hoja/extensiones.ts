import { Extension, Node, ReactNodeViewRenderer, mergeAttributes, type Editor } from '@tiptap/react';
import { NodeSelection, Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state';
import type { Node as PMNode } from '@tiptap/pm/model';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyleKit } from '@tiptap/extension-text-style';
import { TableKit } from '@tiptap/extension-table';
import { SECCIONES_INFORME, leerCampo, llenado, textoDeCampo, type CampoPacs, type DatosCampo } from '@ecovita/shared';
import { TituloVista } from './TituloVista';
import { CampoVista } from './CampoVista';
import { Subindice, Superindice } from './herramientas';
import type { ModoHoja } from './tipos';
import { AtajoFrases } from './atajos';

/**
 * inf-2 (plan-informe-pacs §A1–A4): las piezas de la hoja única. El documento es exactamente «título + bloques» × 4, en
 * el orden de SECCIONES_INFORME: los títulos no se escriben, no se borran y no se mueven (el esquema y un filtro de
 * transacciones lo impiden). Los campos son nodos dentro del texto con su JSON validado (shared/pacs/campos).
 */
const ORDEN = SECCIONES_INFORME.map((s) => s.k);

const Hoja = Node.create({ name: 'doc', topNode: true, content: ORDEN.map(() => 'tituloSeccion block+').join(' ') });

export const TituloSeccion = Node.create({
  name: 'tituloSeccion', atom: true, selectable: false, draggable: false, defining: true, isolating: true,
  addAttributes: () => ({ seccion: { default: ORDEN[0], parseHTML: (el: HTMLElement) => el.getAttribute('data-seccion'), renderHTML: (a: { seccion: string }) => ({ 'data-seccion': a.seccion }) } }),
  parseHTML: () => [{ tag: 'h2[data-seccion]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['h2', mergeAttributes(HTMLAttributes), SECCIONES_INFORME.find((s) => s.k === node.attrs.seccion)?.t ?? ''],
  addNodeView: () => ReactNodeViewRenderer(TituloVista),
});

/** Los títulos siguen siendo los 4 y en su orden después de cualquier cambio (pegar, borrar todo, arrastrar). */
const titulos = (doc: PMNode) => { const t: string[] = []; doc.forEach((n) => { if (n.type.name === 'tituloSeccion') t.push(String(n.attrs.seccion)); }); return t.join(','); };
/** Borrar una selección que cruza títulos (Ctrl+A y Suprimir, por ejemplo): se vacía el texto, los títulos quedan. */
export function borrarSinTitulos(state: EditorState): Transaction | null {
  const { from, to } = state.selection;
  const tramos: { a: number; b: number }[] = [];
  let cruza = false, inicio = -1;
  state.doc.forEach((n, pos) => {
    if (n.type.name === 'tituloSeccion') { if (pos >= from && pos < to) cruza = true; if (inicio >= 0) tramos.push({ a: inicio, b: pos }); inicio = pos + n.nodeSize; }
  });
  if (inicio >= 0) tramos.push({ a: inicio, b: state.doc.content.size });
  if (!cruza) return null;
  const tr = state.tr, vacio = state.schema.nodes.paragraph;
  for (const t of tramos.reverse()) {
    const a = Math.max(t.a, from), b = Math.min(t.b, to);
    if (a >= b || !vacio) continue;
    if (a <= t.a && b >= t.b) tr.replaceWith(t.a, t.b, vacio.create()); else tr.delete(a, b);
  }
  return tr;
}
const Candado = Extension.create({
  name: 'candadoTitulos',
  addProseMirrorPlugins: () => [new Plugin({
    key: new PluginKey('candadoTitulos'),
    filterTransaction: (tr) => !tr.docChanged || titulos(tr.doc) === ORDEN.join(','),
    // Escribir sobre una selección que cruza títulos: se borra el texto (no los títulos) y se escribe donde empezaba
    props: { handleTextInput: (view, _desde, _hasta, texto) => { const tr = borrarSinTitulos(view.state); if (!tr) return false; view.dispatch(tr.insertText(texto)); return true; } },
  })],
  addKeyboardShortcuts() {
    const borrar = () => { const tr = borrarSinTitulos(this.editor.state); if (!tr) return false; this.editor.view.dispatch(tr); return true; };
    return { Backspace: borrar, Delete: borrar };
  },
});

export const Campo = Node.create({
  name: 'campo', group: 'inline', inline: true, atom: true, selectable: true,
  addAttributes: () => ({ campo: { default: null, parseHTML: (el: HTMLElement) => leerCampo(el.getAttribute('data-campo')), renderHTML: (a: { campo: CampoPacs | null }) => (a.campo ? { 'data-campo': JSON.stringify(a.campo) } : {}) } }),
  parseHTML: () => [{ tag: 'span[data-campo]', getAttrs: (el) => (leerCampo((el as HTMLElement).getAttribute('data-campo')) ? null : false) }],
  renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes), node.attrs.campo ? textoDeCampo(node.attrs.campo as CampoPacs) : ''],
  renderText: ({ node }) => (node.attrs.campo ? textoDeCampo(node.attrs.campo as CampoPacs) : ''),
  addStorage: () => ({ datos: {} as DatosCampo, soloLectura: false, modo: 'informe' as ModoHoja }),
  addNodeView: () => ReactNodeViewRenderer(CampoVista),
});

/** Posiciones de los campos (y si están llenos), en orden. */
export function posicionesCampos(doc: PMNode) {
  const out: { pos: number; lleno: boolean }[] = [];
  doc.descendants((n, pos) => { if (n.type.name === 'campo' && n.attrs.campo) out.push({ pos, lleno: llenado(n.attrs.campo as CampoPacs) }); });
  return out;
}

/** Elige el siguiente (o anterior) campo sin llenar; si todos están llenos, el siguiente cualquiera (o ninguno, con
 * `soloPendientes`, como al dar Enter en el último). false si no hay a dónde ir. */
export function irACampo(editor: Editor, atras: boolean, soloPendientes = false) {
  const { state, view } = editor;
  const cs = posicionesCampos(state.doc); if (!cs.length) return false;
  const aqui = state.selection.from, orden = atras ? [...cs].reverse() : cs;
  const pasa = (c: { pos: number }) => (atras ? c.pos < aqui : c.pos > aqui || (c.pos === aqui && !(state.selection instanceof NodeSelection)));
  const pendiente = orden.find((c) => !c.lleno && pasa(c)) ?? orden.find((c) => !c.lleno);
  const sig = soloPendientes ? pendiente : pendiente ?? orden.find(pasa) ?? orden[0];
  if (!sig) return false;
  view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, sig.pos)).scrollIntoView());
  return true;
}

/** Tab / Shift+Tab: de campo en campo (en una lista, sangra o saca el punto, como Word). */
export const NavegarCampos = Extension.create({
  name: 'navegarCampos',
  addKeyboardShortcuts() {
    const ir = (atras: boolean) => {
      if (this.editor.isActive('listItem')) return atras ? this.editor.commands.liftListItem('listItem') : this.editor.commands.sinkListItem('listItem');
      return irACampo(this.editor, atras);
    };
    return { Tab: () => ir(false), 'Shift-Tab': () => ir(true) };
  },
});

/** Interlineado, espacio antes y después (pt) y sangría (ql-indent-N, como la entienden la API y el PDF). */
export const Parrafo = Extension.create({
  name: 'parrafoHoja',
  addGlobalAttributes: () => [{
    types: ['paragraph'],
    attributes: {
      interlineado: { default: null, parseHTML: (el: HTMLElement) => el.style.lineHeight || null, renderHTML: (a: Record<string, string | null>) => (a.interlineado ? { style: `line-height: ${a.interlineado}` } : {}) },
      antes: { default: null, parseHTML: (el: HTMLElement) => el.style.marginTop || null, renderHTML: (a: Record<string, string | null>) => (a.antes ? { style: `margin-top: ${a.antes}` } : {}) },
      despues: { default: null, parseHTML: (el: HTMLElement) => el.style.marginBottom || null, renderHTML: (a: Record<string, string | null>) => (a.despues ? { style: `margin-bottom: ${a.despues}` } : {}) },
      sangria: { default: 0, parseHTML: (el: HTMLElement) => Number(/ql-indent-(\d)/.exec(el.className)?.[1] ?? 0), renderHTML: (a: Record<string, number>) => (a.sangria ? { class: `ql-indent-${a.sangria}` } : {}) },
    },
  }],
});

export const extensionesHoja = () => [
  Hoja, TituloSeccion, Candado, AtajoFrases, Campo, NavegarCampos, Parrafo, Subindice, Superindice,
  StarterKit.configure({ document: false, code: false, codeBlock: false, horizontalRule: false, link: false, heading: false, undoRedo: { depth: 200 } }),
  TextAlign.configure({ types: ['paragraph'], alignments: ['left', 'center', 'right', 'justify'] }),
  TextStyleKit.configure({ lineHeight: false }),
  TableKit.configure({ table: { resizable: false } }),
];

/** El editor de una frase: lo mismo que la hoja (formato y campos) pero sin los 4 títulos. */
export const extensionesFrase = () => [
  AtajoFrases, Campo, NavegarCampos, Parrafo, Subindice, Superindice,
  StarterKit.configure({ code: false, codeBlock: false, horizontalRule: false, link: false, heading: false, undoRedo: { depth: 100 } }),
  TextAlign.configure({ types: ['paragraph'], alignments: ['left', 'center', 'right', 'justify'] }),
  TextStyleKit.configure({ lineHeight: false }),
  TableKit.configure({ table: { resizable: false } }),
];

declare module '@tiptap/core' {
  interface Storage { campo: { datos: DatosCampo; soloLectura: boolean; modo: ModoHoja } }
}

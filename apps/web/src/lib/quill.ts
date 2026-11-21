import Quill from 'quill';
import QuillTableBetter from 'quill-table-better';
import 'quill/dist/quill.snow.css';
import 'quill-table-better/dist/quill-table-better.css';

/**
 * Registro único de Quill 2 para todo Ecognia (pacs-quill-shared.js del CRM): fuentes, tamaño libre (pt o px),
 * interlineado y espaciado de párrafo, cuadros tipo Word (quill-table-better 1.2.3, la misma del CRM) e íconos propios.
 * El registro de Quill es global y la librería de cuadros reemplaza los cuadros de fábrica: por eso todos los editores
 * (informe PACS, plantillas médico-legales…) llaman a registrarQuill() y usan `table: false` + `table-better`.
 */
export const FUENTES = ['sans-serif', 'serif', 'monospace', 'arial', 'calibri', 'times-new-roman'];
export const TAMANOS_PT: (string | false)[] = ['8pt', '9pt', '10pt', '10.5pt', false, '12pt', '13pt', '14pt', '16pt', '18pt', '20pt', '24pt', '28pt', '36pt'];
export const INTERLINEADOS = ['1', '1.15', '1.5', '2', '2.5', '3'];
export const ESPACIOS = ['0pt', '6pt', '12pt', '18pt', '24pt'];
/** Formatos que quita «Borrar formato» (las listas y los cuadros se respetan). */
export const FMT_TEXTO = ['bold', 'italic', 'underline', 'strike', 'script', 'font', 'size', 'color', 'background', 'link', 'code'];
export const FMT_PARRAFO = ['align', 'indent', 'interlineado', 'espacio-antes', 'espacio-despues', 'blockquote'];
/** Botones activos dentro de un cuadro (los de la librería + los nuestros, estos solo en una celda). */
export const EN_CUADRO = ['bold', 'italic', 'underline', 'strike', 'size', 'color', 'background', 'font', 'list', 'header', 'align', 'link'];
export const EN_CELDA = ['clean', 'espaciado', 'script', 'uppercase', 'lowercase', 'cuadro', 'hoja'];

export const TABLAS_ES = {
  col: 'Columna', insColL: 'Insertar columna a la izquierda', insColR: 'Insertar columna a la derecha', delCol: 'Eliminar columna', selCol: 'Seleccionar columna',
  row: 'Fila', headerRow: 'Fila de encabezado', insRowAbv: 'Insertar fila arriba', insRowBlw: 'Insertar fila abajo', delRow: 'Eliminar fila', selRow: 'Seleccionar fila',
  mCells: 'Combinar celdas', sCell: 'Dividir celda', tblProps: 'Propiedades del cuadro', cellProps: 'Propiedades de la celda',
  insParaOTbl: 'Insertar párrafo fuera del cuadro', insB4: 'Párrafo antes del cuadro', insAft: 'Párrafo después del cuadro', copyTable: 'Copiar cuadro', delTable: 'Eliminar cuadro',
  border: 'Borde', color: 'Color', width: 'Ancho', background: 'Fondo', dims: 'Dimensiones', height: 'Alto', padding: 'Relleno',
  tblCellTxtAlm: 'Alineación del texto en la celda', alCellTxtL: 'Alinear a la izquierda', alCellTxtC: 'Centrar', alCellTxtR: 'Alinear a la derecha', jusfCellTxt: 'Justificar',
  alCellTxtT: 'Arriba', alCellTxtM: 'En medio', alCellTxtB: 'Abajo', dimsAlm: 'Dimensiones y alineación',
  alTblL: 'Cuadro a la izquierda', tblC: 'Cuadro centrado', alTblR: 'Cuadro a la derecha', save: 'Guardar', cancel: 'Cancelar',
  colorMsg: 'Color no válido. Prueba «#FF0000», «rgb(255,0,0)» o «red».', dimsMsg: 'Valor no válido. Prueba «10px», «2em», «2%» o solo «2».',
  colorPicker: 'Selector de color', removeColor: 'Quitar color', black: 'Negro', dimGrey: 'Gris oscuro', grey: 'Gris', lightGrey: 'Gris claro', white: 'Blanco',
  red: 'Rojo', orange: 'Naranja', yellow: 'Amarillo', lightGreen: 'Verde claro', green: 'Verde', aquamarine: 'Aguamarina', turquoise: 'Turquesa',
  lightBlue: 'Azul claro', blue: 'Azul', purple: 'Morado',
};

const SVG = (c: string) => `<svg viewBox="0 0 18 18">${c}</svg>`;
let hecho = false;
export function registrarQuill() {
  if (hecho) return; hecho = true;
  const Font = Quill.import('formats/font') as { whitelist: string[] | null };
  Font.whitelist = [...new Set([...(Font.whitelist ?? []), ...FUENTES])]; Quill.register(Font as never, true);
  const Size = Quill.import('attributors/style/size') as { whitelist: string[] | null };
  Size.whitelist = null; Quill.register(Size as never, true);
  Quill.register({ 'modules/table-better': QuillTableBetter }, true);
  const P = Quill.import('parchment') as { Scope: { BLOCK: number }; StyleAttributor: new (n: string, css: string, o: object) => object };
  const b = (whitelist: string[]) => ({ scope: P.Scope.BLOCK, whitelist });
  Quill.register(new P.StyleAttributor('interlineado', 'line-height', b(INTERLINEADOS)) as never, true);
  Quill.register(new P.StyleAttributor('espacio-antes', 'margin-top', b(ESPACIOS)) as never, true);
  Quill.register(new P.StyleAttributor('espacio-despues', 'margin-bottom', b(ESPACIOS)) as never, true);
  const ic = Quill.import('ui/icons') as Record<string, string>;
  ic.espaciado = SVG('<line class="ql-stroke" x1="8" x2="16" y1="4" y2="4"/><line class="ql-stroke" x1="8" x2="16" y1="9" y2="9"/><line class="ql-stroke" x1="8" x2="16" y1="14" y2="14"/><polyline class="ql-stroke" points="2.5 5 4.5 3 6.5 5"/><polyline class="ql-stroke" points="2.5 13 4.5 15 6.5 13"/><line class="ql-stroke" x1="4.5" x2="4.5" y1="3" y2="15"/>');
  ic.cuadro = SVG('<rect class="ql-stroke" height="12" width="14" x="2" y="3" rx="1"/><line class="ql-stroke" x1="2" x2="16" y1="7" y2="7"/><line class="ql-stroke" x1="2" x2="16" y1="11" y2="11"/><line class="ql-stroke" x1="7" x2="7" y1="3" y2="15"/><line class="ql-stroke" x1="11" x2="11" y1="3" y2="15"/>');
  ic.hoja = SVG('<path class="ql-stroke" d="M4 2.5h7l3 3v10H4z"/><polyline class="ql-stroke" points="11 2.5 11 5.5 14 5.5"/><line class="ql-stroke" x1="6.5" x2="11.5" y1="9" y2="9"/><line class="ql-stroke" x1="6.5" x2="11.5" y1="12" y2="12"/>');
  ic.uppercase = SVG('<text x="1.5" y="13.5" font-size="10" font-weight="700" class="ql-fill" font-family="sans-serif">AA</text>');
  ic.lowercase = SVG('<text x="2" y="13.5" font-size="10" font-weight="700" class="ql-fill" font-family="sans-serif">aa</text>');
}
/** Módulo de cuadros listo para las opciones de Quill (menús en español). */
export const modTablas = (menus = ['column', 'row', 'merge', 'table', 'cell', 'wrap', 'delete'], extra: object = {}) => ({
  table: false, 'table-better': { language: { name: 'es_ES', content: TABLAS_ES }, menus, toolbarTable: false, ...extra },
  keyboard: { bindings: (QuillTableBetter as unknown as { keyboardBindings: object }).keyboardBindings },
});
/** Pone HTML en el editor sin romper los cuadros (la librería pide updateContents en vez de setContents). */
export function ponerHtml(q: Quill, html: string, src: 'silent' | 'api' | 'user' = 'silent') {
  const mod = q.getModule('table-better') as { hideTools?: () => void } | undefined;
  try { mod?.hideTools?.(); } catch { /* nada */ }
  q.setContents([], 'silent');
  q.updateContents(q.clipboard.convert({ html: html || '', text: '' }), src);
  const n = q.getLength();
  if (n > 1 && q.getText(n - 2, 2) === '\n\n' && !(q.getLine(n - 1)[0]?.domNode as HTMLElement | undefined)?.closest?.('table')) q.deleteText(n - 1, 1, 'silent');
}
/** HTML limpio para guardar: sin las piezas internas de la librería de cuadros. Vacío → ''. */
export function leerHtml(q: Quill): string {
  let html = q.root.innerHTML;
  if (html.includes('<table')) {
    const t = document.createElement('template'); t.innerHTML = html;
    const c = t.content;
    c.querySelectorAll('temporary, .ql-table-temporary').forEach((n) => n.remove());
    c.querySelectorAll('.ql-cell-focused, .ql-cell-selected').forEach((n) => n.classList.remove('ql-cell-focused', 'ql-cell-selected'));
    c.querySelectorAll('[data-cell]').forEach((n) => n.removeAttribute('data-cell'));
    c.querySelectorAll('[class=""]').forEach((n) => n.removeAttribute('class'));
    c.querySelectorAll('td[rowspan="1"], th[rowspan="1"]').forEach((n) => n.removeAttribute('rowspan'));
    c.querySelectorAll('td[colspan="1"], th[colspan="1"]').forEach((n) => n.removeAttribute('colspan'));
    html = t.innerHTML;
  }
  html = html.replace(/<span class="ql-ui"[^>]*><\/span>/g, '');
  return html === '<p><br></p>' || html.replace(/<[^>]*>/g, '').trim() === '' && !/<(table|hr)/i.test(html) ? '' : html;
}
export { Quill, QuillTableBetter };

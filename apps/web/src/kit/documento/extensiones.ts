import { mergeAttributes, Node } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyleKit } from '@tiptap/extension-text-style';
import { TableKit } from '@tiptap/extension-table';
import { PIEZAS_SISTEMA, etiquetaDato } from '@ecovita/shared';

/**
 * doc-1: las extensiones del editor de documentos. Cada bloque propio (Dato, imagen del sistema, línea, espacio, salto
 * de página, columnas y N.° de página) es un nodo de TipTap que se ve como una ficha en el editor; cómo sale en el papel
 * lo decide el dibujante único de shared. Clases de Tailwind en el nodo (sin CSS propio, R1–R10).
 */
const FICHA = 'inline-flex items-center gap-1 rounded-sm bg-primary/15 px-1 text-foreground ring-1 ring-primary/40';
const BLOQUE = 'my-2 flex items-center justify-center gap-2 rounded-md border border-dashed border-border bg-muted/40 p-2 text-xs text-muted-foreground select-none';
const atr = (nombre: string, def: unknown, num = false) => ({
  [nombre]: { default: def, parseHTML: (el: HTMLElement) => { const v = el.getAttribute(`data-${nombre}`); return num ? Number(v) || def : v ?? def; }, renderHTML: (a: Record<string, unknown>) => ({ [`data-${nombre}`]: a[nombre] }) },
});

export const Dato = Node.create({
  name: 'dato', group: 'inline', inline: true, atom: true, selectable: true,
  addAttributes: () => atr('campo', 'paciente.nombre'),
  parseHTML: () => [{ tag: 'span[data-campo]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { class: FICHA, title: 'Dato: se llena solo' }), etiquetaDato(String(node.attrs.campo))],
});

export const NumeroPagina = Node.create({
  name: 'numeroPagina', group: 'inline', inline: true, atom: true,
  parseHTML: () => [{ tag: 'span[data-pagina]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { 'data-pagina': '', class: FICHA }), 'N.° de página'],
});

const NOMBRE_IMG: Record<string, string> = { logo: 'Logo de la clínica', firma: 'Firma del médico', sello: 'Sello' };
export const ImagenDoc = Node.create({
  name: 'imagenDoc', group: 'block', atom: true,
  addAttributes: () => ({ ...atr('fuente', 'logo'), ...atr('ancho', 40, true), ...atr('alin', 'centro') }),
  parseHTML: () => [{ tag: 'div[data-fuente]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { class: BLOQUE }), `${NOMBRE_IMG[String(node.attrs.fuente)] ?? 'Imagen'} · ${node.attrs.ancho} mm`],
});

const NOMBRE_LINEA: Record<string, string> = { raya: 'Línea', puntos: 'Línea de puntos', doble: 'Línea doble' };
export const LineaDoc = Node.create({
  name: 'lineaDoc', group: 'block', atom: true,
  addAttributes: () => atr('estilo', 'raya'),
  parseHTML: () => [{ tag: 'div[data-estilo]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { class: BLOQUE }), NOMBRE_LINEA[String(node.attrs.estilo)] ?? 'Línea'],
});

export const EspacioDoc = Node.create({
  name: 'espacioDoc', group: 'block', atom: true,
  addAttributes: () => atr('alto', 8, true),
  parseHTML: () => [{ tag: 'div[data-alto]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { class: BLOQUE }), `Espacio de ${node.attrs.alto} mm`],
});

export const SaltoDoc = Node.create({
  name: 'saltoDoc', group: 'block', atom: true,
  parseHTML: () => [{ tag: 'div[data-salto]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-salto': '', class: BLOQUE }), 'Salto de página'],
});

/** doc-2: pieza que arma el sistema (datos del paciente, firmas…): se mueve o se quita, su contenido no se edita. */
export const SistemaDoc = Node.create({
  name: 'sistemaDoc', group: 'block', atom: true, draggable: true,
  addAttributes: () => atr('pieza', 'texto'),
  parseHTML: () => [{ tag: 'div[data-pieza]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { class: `${BLOQUE} border-primary/50 bg-primary/10 text-foreground` }),
    `${PIEZAS_SISTEMA[node.attrs.pieza as keyof typeof PIEZAS_SISTEMA] ?? 'Pieza del sistema'} · lo llena el sistema`],
});

export const Columna = Node.create({
  name: 'columna', content: 'block+', isolating: true,
  parseHTML: () => [{ tag: 'div[data-columna]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-columna': '', class: 'min-w-0 rounded-sm border border-dashed border-border p-2' }), 0],
});
export const Columnas = Node.create({
  name: 'columnas', group: 'block', content: 'columna{2,3}', isolating: true,
  addAttributes: () => ({ ...atr('n', 2, true), ...atr('anchos', null) }),
  parseHTML: () => [{ tag: 'div[data-n]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { class: `my-2 grid gap-2 ${node.attrs.n === 3 ? 'grid-cols-3' : 'grid-cols-2'}` }), 0],
});

/** Todas las extensiones del editor, en el orden en que se registran. */
export const extensionesDocumento = () => [
  StarterKit.configure({
    code: false, codeBlock: false, blockquote: false, horizontalRule: false, link: false,
    heading: { levels: [1, 2, 3] },
    bulletList: { HTMLAttributes: { class: 'my-1 list-disc pl-6' } },
    orderedList: { HTMLAttributes: { class: 'my-1 list-decimal pl-6' } },
    paragraph: { HTMLAttributes: { class: 'my-1' } },
  }),
  TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right', 'justify'] }),
  TextStyleKit.configure({ backgroundColor: false, fontFamily: false, lineHeight: false }),
  TableKit.configure({ table: { resizable: false, HTMLAttributes: { class: 'my-2 w-full border-collapse text-sm' } },
    tableCell: { HTMLAttributes: { class: 'border border-border p-1 align-top' } }, tableHeader: { HTMLAttributes: { class: 'border border-border bg-muted p-1 text-left font-semibold' } } }),
  Dato, NumeroPagina, ImagenDoc, LineaDoc, EspacioDoc, SaltoDoc, SistemaDoc, Columna, Columnas,
];

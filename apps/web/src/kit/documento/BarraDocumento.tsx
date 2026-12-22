import { useRef, type ReactNode } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Braces, Italic, List, ListOrdered, PaintBucket, Palette, Plus, Redo2, Strikethrough, Type, Underline, Undo2 } from 'lucide-react';
import { CAMPOS_DATO, GRUPOS_DATO, PIEZAS_SISTEMA, SOLO_CORREO, grupoDe, type PiezaSistema } from '@ecovita/shared';
import { Boton } from '../Boton';
import { abrirMenu, type ItemMenu } from '../Menu';
import { COLORES_LETRA } from './colores';

/**
 * doc-1: barra del editor de documentos. Deshacer y rehacer, formato del texto, alineación, listas, «Dato» (paciente,
 * médico, documento, clínica) e «Insertar bloque». Todo con Boton y el menú ⋯ del kit; objetivos de 48 px y 8 px entre
 * ellos (reglas de espaciado), y cada botón con su nombre para lectores de pantalla.
 */
/** doc-2b: color de las franjas del diseño (la línea; el fondo claro sale de él). null = el azul de siempre. */
const FRANJAS: [string, string | null][] = [['Original', null], ['Azul marino', '#1e3a8a'], ['Gris', '#64748b'], ['Verde', '#16a34a'], ['Rojo', '#dc2626'], ['Ámbar', '#d97706'], ['Violeta', '#7c3aed'], ['Sin franja', 'ninguna']];
const TAMANOS = [8, 9, 10, 11, 12, 14, 16, 18, 24];

function B({ nombre, activo, onClick, disabled, children }: { nombre: string; activo?: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; disabled?: boolean; children: ReactNode }) {
  return <Boton variante="ghost" tamano="sm" aria-label={nombre} title={nombre} presionado={activo} disabled={disabled} onClick={onClick}>{children}</Boton>;
}

export type OpcionesBarra = {
  /** «texto»: solo deshacer, negrita, cursiva, subrayado y Datos (lo que guarda una plantilla de texto). */
  modo?: 'completo' | 'texto';
  /** Datos que se ofrecen (todos si no se indica). */
  datos?: string[];
  /** Piezas del sistema que se pueden insertar (doc-2). */
  piezas?: PiezaSistema[];
  /** Color de las franjas del diseño: el actual y cómo cambiarlo (doc-2b). */
  franjas?: { valor?: string; poner: (v: string | null) => void };
};

export function BarraDocumento({ editor, modo = 'completo', datos, piezas = [], franjas }: { editor: Editor } & OpcionesBarra) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      b: e.isActive('bold'), i: e.isActive('italic'), u: e.isActive('underline'), s: e.isActive('strike'),
      izq: e.isActive({ textAlign: 'left' }), centro: e.isActive({ textAlign: 'center' }), der: e.isActive({ textAlign: 'right' }), just: e.isActive({ textAlign: 'justify' }),
      ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), deshacer: e.can().undo(), rehacer: e.can().redo(),
      estilo: e.isActive('heading', { level: 1 }) ? 'Título 1' : e.isActive('heading', { level: 2 }) ? 'Título 2' : e.isActive('heading', { level: 3 }) ? 'Título 3' : 'Párrafo',
    }),
  });
  const c = () => editor.chain().focus();
  const menu = (e: React.MouseEvent<HTMLButtonElement>, items: ItemMenu[]) => abrirMenu(e.currentTarget, items);

  const estilos = (e: React.MouseEvent<HTMLButtonElement>) => menu(e, [
    { txt: 'Párrafo', fn: () => c().setParagraph().run() },
    ...([1, 2, 3] as const).map((n) => ({ txt: `Título ${n}`, fn: () => c().toggleHeading({ level: n }).run() })),
  ]);
  const tamano = (e: React.MouseEvent<HTMLButtonElement>) => menu(e, [
    { txt: 'Tamaño de la página', fn: () => c().unsetFontSize().run() }, '-',
    ...TAMANOS.map((t) => ({ txt: `${t} pt`, fn: () => c().setFontSize(`${t}pt`).run() })),
  ]);
  const color = (e: React.MouseEvent<HTMLButtonElement>) => menu(e, COLORES_LETRA.map(([txt, v]) => ({ txt, ico: 'palette', fn: () => (v ? c().setColor(v).run() : c().unsetColor().run()) })));
  const otro = useRef<HTMLInputElement>(null);
  const propio = !!franjas?.valor && !FRANJAS.some(([, v]) => v === franjas.valor);
  const menuFranjas = (e: React.MouseEvent<HTMLButtonElement>) => franjas && menu(e, [
    ...FRANJAS.map(([txt, v]) => ({ txt: (franjas.valor ?? null) === v ? `${txt} · actual` : txt, ico: 'palette', fn: () => franjas.poner(v) })),
    '-', { txt: propio ? 'Otro color… · actual' : 'Otro color…', ico: 'palette', fn: () => otro.current?.click() },
  ]);
  const dato = (e: React.MouseEvent<HTMLButtonElement>) => menu(e, CAMPOS_DATO.filter((d) => (datos ? datos.includes(d.campo) : !SOLO_CORREO.includes(grupoDe(d.campo)))).map((d) => ({
    txt: `${GRUPOS_DATO[grupoDe(d.campo)]} · ${d.etiqueta}`, fn: () => c().insertContent({ type: 'dato', attrs: { campo: d.campo } }).run(),
  })));
  const bloque = (e: React.MouseEvent<HTMLButtonElement>) => {
    /* Con un bloque entero seleccionado (p. ej. una pieza del sistema), el nuevo va después y no lo reemplaza. */
    const ins = (type: string, attrs?: Record<string, unknown>) => () => {
      const sel = editor.state.selection, nodo = attrs ? { type, attrs } : { type };
      return 'node' in sel ? c().insertContentAt(sel.to, nodo).run() : c().insertContent(nodo).run();
    };
    const cols = (n: 2 | 3) => () => c().insertContent({ type: 'columnas', attrs: { n }, content: Array.from({ length: n }, () => ({ type: 'columna', content: [{ type: 'paragraph' }] })) }).run();
    menu(e, [
      { txt: 'Logo de la clínica', ico: 'image', fn: ins('imagenDoc', { fuente: 'logo', ancho: 36, alin: 'izq' }) },
      { txt: 'Firma del médico', ico: 'signature', fn: ins('imagenDoc', { fuente: 'firma', ancho: 44, alin: 'centro' }) },
      { txt: 'Sello', ico: 'stamp', fn: ins('imagenDoc', { fuente: 'sello', ancho: 30, alin: 'centro' }) }, '-',
      { txt: 'Línea', ico: 'minus', fn: ins('lineaDoc', { estilo: 'raya' }) },
      { txt: 'Línea de puntos', ico: 'minus', fn: ins('lineaDoc', { estilo: 'puntos' }) },
      { txt: 'Línea doble', ico: 'minus', fn: ins('lineaDoc', { estilo: 'doble' }) },
      { txt: 'Espacio', ico: 'ruler', fn: ins('espacioDoc', { alto: 8 }) },
      { txt: 'Salto de página', ico: 'file-text', fn: ins('saltoDoc') }, '-',
      { txt: 'Dos columnas', ico: 'columns-2', fn: cols(2) },
      { txt: 'Tres columnas', ico: 'columns-2', fn: cols(3) },
      { txt: 'Tabla de 3 × 3', ico: 'table', fn: () => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
      { txt: 'N.° de página', ico: 'hash', fn: ins('numeroPagina') },
      ...(piezas.length ? ['-' as const, ...piezas.map((p) => ({ txt: `${PIEZAS_SISTEMA[p]} (sistema)`, ico: 'bot', fn: ins('sistemaDoc', { pieza: p }) }))] : []),
    ]);
  };

  return (
    <div role="toolbar" aria-label="Formato del documento" className="flex flex-wrap items-center gap-2">
      <B nombre="Deshacer (Ctrl+Z)" disabled={!s.deshacer} onClick={() => c().undo().run()}><Undo2 className="crm-ico" /></B>
      <B nombre="Rehacer (Ctrl+Y)" disabled={!s.rehacer} onClick={() => c().redo().run()}><Redo2 className="crm-ico" /></B>
      {modo === 'completo' && <Boton variante="ghost" tamano="sm" title="Estilo del texto" onClick={estilos}><Type className="crm-ico" />{s.estilo}</Boton>}
      <B nombre="Negrita (Ctrl+B)" activo={s.b} onClick={() => c().toggleBold().run()}><Bold className="crm-ico" /></B>
      <B nombre="Cursiva (Ctrl+I)" activo={s.i} onClick={() => c().toggleItalic().run()}><Italic className="crm-ico" /></B>
      <B nombre="Subrayado (Ctrl+U)" activo={s.u} onClick={() => c().toggleUnderline().run()}><Underline className="crm-ico" /></B>
      {modo === 'completo' && <>
      <B nombre="Tachado" activo={s.s} onClick={() => c().toggleStrike().run()}><Strikethrough className="crm-ico" /></B>
      <B nombre="Color del texto" onClick={color}><Palette className="crm-ico" /></B>
      <Boton variante="ghost" tamano="sm" title="Tamaño de la letra" onClick={tamano}>Tamaño</Boton>
      <B nombre="Alinear a la izquierda" activo={s.izq} onClick={() => c().setTextAlign('left').run()}><AlignLeft className="crm-ico" /></B>
      <B nombre="Centrar" activo={s.centro} onClick={() => c().setTextAlign('center').run()}><AlignCenter className="crm-ico" /></B>
      <B nombre="Alinear a la derecha" activo={s.der} onClick={() => c().setTextAlign('right').run()}><AlignRight className="crm-ico" /></B>
      <B nombre="Justificar" activo={s.just} onClick={() => c().setTextAlign('justify').run()}><AlignJustify className="crm-ico" /></B>
      <B nombre="Lista con viñetas" activo={s.ul} onClick={() => c().toggleBulletList().run()}><List className="crm-ico" /></B>
      <B nombre="Lista numerada" activo={s.ol} onClick={() => c().toggleOrderedList().run()}><ListOrdered className="crm-ico" /></B>
      </>}
      <Boton variante="soft" tamano="sm" onClick={dato}><Braces className="crm-ico" />Dato</Boton>
      {modo === 'completo' && <Boton variante="soft" tamano="sm" onClick={bloque}><Plus className="crm-ico" />Insertar bloque</Boton>}
      {franjas && <>
        <Boton variante="soft" tamano="sm" title="Color de las franjas: membrete, títulos de sección y banda del pie" onClick={menuFranjas}><PaintBucket className="crm-ico" />Franjas</Boton>
        <input ref={otro} type="color" className="sr-only" tabIndex={-1} aria-label="Otro color de las franjas" value={propio ? franjas.valor : '#0284c7'} onChange={(e) => franjas.poner(e.target.value)} />
      </>}
    </div>
  );
}

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import {
  AArrowDown, AArrowUp, AlignCenter, AlignJustify, AlignLeft, AlignRight, Baseline, Bold, Braces, CaseSensitive, Database, Highlighter, IndentDecrease, IndentIncrease,
  Italic, List, ListOrdered, Maximize2, Minimize2, Omega, Paintbrush, Quote, Redo2, RemoveFormatting, Search, Strikethrough, Subscript, Superscript, Table, Underline, Undo2, UnfoldVertical,
} from 'lucide-react';
import { CLAVES_DATO, TIPOS_CAMPO, campoDeTipo, campoNuevo, idCampo, type CampoPacs, type ClaveDato, type DatosCampo, type TipoCampoPacs } from '@ecovita/shared';
import { NodeSelection } from '@tiptap/pm/state';
import { abrirMenu, type ItemMenu } from '@/kit';
import { cn } from '@/lib/utils';
import { COLORES_LETRA, COLORES_RESALTE } from '@/kit/documento/colores';
import { FUENTES_HOJA } from './compat';
import { Buscar } from './Buscar';
import {
  CAMPOS_RAPIDOS, ORDEN_CASOS, TAMANOS, TAMANO_BASE, borrarFormato, cambiarCaso, cambiarTamano, contarPalabras, copiarFormato, sangria, siguienteCaso, type Caso,
} from './herramientas';

/**
 * inf-2 (plan §A2, Carlos 21-dic-2026): barra de la hoja como la de Word. Historial · letra · mayúsculas · color ·
 * párrafo · formato · insertar · herramientas. Botones de 48 px en táctil con 8 px entre grupos; los menús son el ⋯ del
 * kit. En celular la barra se desliza de lado (nunca ensancha la página).
 */
const INTERLINEADOS = ['1', '1.15', '1.5', '2'];
const ESPACIOS = ['0pt', '3pt', '6pt', '12pt'];
const SIMBOLOS = ['±', '°', '×', 'µ', '≤', '≥', '→', '←', '½', '¼', '²', '³', 'α', 'β', 'Δ'];
const NOMBRE_CASO: Record<Caso, string> = { oracion: 'Tipo oración', minusculas: 'minúsculas', mayusculas: 'MAYÚSCULAS', palabras: 'Cada Palabra', alternar: 'aLTERNAR' };
const NOMBRE_FUENTE: Record<string, string> = { 'sans-serif': 'Sans Serif', serif: 'Serif', monospace: 'Monoespaciada', arial: 'Arial', calibri: 'Calibri', 'times-new-roman': 'Times New Roman' };

function B({ nombre, activo, onClick, disabled, children }: { nombre: string; activo?: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={nombre} title={nombre} aria-pressed={activo} disabled={disabled} onClick={onClick}
      className={cn('inline-flex h-9 min-w-9 flex-none items-center justify-center gap-1 rounded-md px-2 text-sm text-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-40 pointer-coarse:min-h-12 pointer-coarse:min-w-12 [&>svg]:size-4',
        activo && 'bg-primary/15 text-primary')}>{children}</button>
  );
}
const Sep = () => <span aria-hidden="true" className="mx-1 h-6 w-px flex-none bg-border" />;
const menu = (ev: React.MouseEvent<HTMLButtonElement>, items: ItemMenu[]) => abrirMenu(ev.currentTarget, items);

export function BarraHoja({ editor: ed, completa, setCompleta }: { editor: Editor; completa: boolean; setCompleta: (v: boolean) => void }) {
  const s = useEditorState({ editor: ed, selector: ({ editor: e }) => ({
    b: e.isActive('bold'), i: e.isActive('italic'), u: e.isActive('underline'), t: e.isActive('strike'), sub: e.isActive('subindice'), sup: e.isActive('superindice'),
    ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), cita: e.isActive('blockquote'), tabla: e.isActive('table'),
    izq: e.isActive({ textAlign: 'left' }), centro: e.isActive({ textAlign: 'center' }), der: e.isActive({ textAlign: 'right' }), just: e.isActive({ textAlign: 'justify' }),
    deshacer: e.can().undo(), rehacer: e.can().redo(), tam: String(e.getAttributes('textStyle').fontSize ?? TAMANO_BASE), palabras: contarPalabras(e),
  }) });
  const c = () => ed.chain().focus();
  const [caso, setCaso] = useState<Caso>('oracion'), [brocha, setBrocha] = useState(false), [buscar, setBuscar] = useState(false);
  const terminarBrocha = useRef<(() => void) | null>(null);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key === 'F3' && ed.isFocused) { e.preventDefault(); const sig = siguienteCaso(caso); setCaso(sig); cambiarCaso(ed, sig); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && ed.isFocused) { e.preventDefault(); setBuscar(true); }
    };
    document.addEventListener('keydown', tecla); return () => document.removeEventListener('keydown', tecla);
  }, [ed, caso]);
  const brochear = (fija: boolean) => {
    if (brocha) { terminarBrocha.current?.(); return; }
    setBrocha(true); terminarBrocha.current = copiarFormato(ed, fija, () => { setBrocha(false); terminarBrocha.current = null; });
  };
  const datos = ed.storage.campo.datos as DatosCampo;
  /** Inserta el campo con un id libre y lo deja elegido: se abre su ventanita (llenar) o su constructor (plantilla). */
  const ponerCampo = (campo: CampoPacs) => {
    const usados: string[] = [];
    ed.state.doc.descendants((n) => { if (n.type.name === 'campo' && n.attrs.campo) usados.push((n.attrs.campo as CampoPacs).id); });
    if (!c().insertContent({ type: 'campo', attrs: { campo: campoNuevo({ ...campo, id: idCampo(usados) }) } }).run()) return;
    const pos = ed.state.selection.from - 1;
    // Después de que el menú se cierre y devuelva el foco a su botón: si no, la ventanita se cerraría al nacer
    setTimeout(() => { if (ed.state.doc.nodeAt(pos)?.type.name === 'campo') { ed.commands.focus(); ed.view.dispatch(ed.state.tr.setSelection(NodeSelection.create(ed.state.doc, pos))); } }, 50);
  };
  // El modo se lee al tocar (no al dibujar): la barra puede dibujarse antes de que la hoja sepa si es plantilla
  const tiposCampo = () => ed.storage.campo.modo === 'plantilla' ? (Object.keys(TIPOS_CAMPO) as TipoCampoPacs[]).filter((t) => t !== 'dato').map((t) => ({ txt: TIPOS_CAMPO[t], fn: () => ponerCampo(campoDeTipo(t, 'c')) }))
    : CAMPOS_RAPIDOS.map((x) => ({ txt: x.txt, fn: () => ponerCampo(x.campo()) }));
  return (
    <div className="sticky top-0 z-10 grid gap-2 rounded-xl border border-border bg-card p-2">
      <div role="toolbar" aria-label="Formato del informe" className="flex flex-wrap items-center gap-1 max-md:flex-nowrap max-md:overflow-x-auto">
        <B nombre="Deshacer (Ctrl+Z)" disabled={!s.deshacer} onClick={() => c().undo().run()}><Undo2 /></B>
        <B nombre="Rehacer (Ctrl+Y)" disabled={!s.rehacer} onClick={() => c().redo().run()}><Redo2 /></B>
        <Sep />
        <B nombre="Fuente" onClick={(e) => menu(e, [{ txt: 'De la hoja', fn: () => c().unsetFontFamily().run() }, ...Object.entries(FUENTES_HOJA).map(([k, v]) => ({ txt: NOMBRE_FUENTE[k] ?? k, fn: () => c().setFontFamily(v).run() }))])}>Fuente ▾</B>
        <B nombre="Tamaño de la letra" onClick={(e) => menu(e, TAMANOS.map((t) => ({ txt: t.replace('pt', ' pt'), ico: t === s.tam ? 'check' : undefined, fn: () => c().setFontSize(t).run() })))}>{s.tam.replace('pt', '')} ▾</B>
        <B nombre="Aumentar tamaño (Ctrl+Shift+>)" onClick={() => cambiarTamano(ed, 1)}><AArrowUp /></B>
        <B nombre="Disminuir tamaño (Ctrl+Shift+<)" onClick={() => cambiarTamano(ed, -1)}><AArrowDown /></B>
        <Sep />
        <B nombre="Negrita (Ctrl+B)" activo={s.b} onClick={() => c().toggleBold().run()}><Bold /></B>
        <B nombre="Cursiva (Ctrl+I)" activo={s.i} onClick={() => c().toggleItalic().run()}><Italic /></B>
        <B nombre="Subrayado (Ctrl+U)" activo={s.u} onClick={() => c().toggleUnderline().run()}><Underline /></B>
        <B nombre="Tachado" activo={s.t} onClick={() => c().toggleStrike().run()}><Strikethrough /></B>
        <B nombre="Superíndice" activo={s.sup} onClick={() => c().toggleMark('superindice').run()}><Superscript /></B>
        <B nombre="Subíndice" activo={s.sub} onClick={() => c().toggleMark('subindice').run()}><Subscript /></B>
        <B nombre="Mayúsculas y minúsculas (Shift+F3)" onClick={(e) => menu(e, ORDEN_CASOS.map((k) => ({ txt: NOMBRE_CASO[k], fn: () => { setCaso(k); cambiarCaso(ed, k); } })))}><CaseSensitive /> ▾</B>
        <B nombre="Color de la letra" onClick={(e) => menu(e, COLORES_LETRA.map(([t, v]) => ({ txt: t, fn: () => (v ? c().setColor(v).run() : c().unsetColor().run()) })))}><Baseline /> ▾</B>
        <B nombre="Resaltar" onClick={(e) => menu(e, COLORES_RESALTE.map(([t, v]) => ({ txt: t, fn: () => (v ? c().setBackgroundColor(v).run() : c().unsetBackgroundColor().run()) })))}><Highlighter /> ▾</B>
        <Sep />
        <B nombre="Alinear a la izquierda" activo={s.izq} onClick={() => c().setTextAlign('left').run()}><AlignLeft /></B>
        <B nombre="Centrar" activo={s.centro} onClick={() => c().setTextAlign('center').run()}><AlignCenter /></B>
        <B nombre="Alinear a la derecha" activo={s.der} onClick={() => c().setTextAlign('right').run()}><AlignRight /></B>
        <B nombre="Justificar" activo={s.just} onClick={() => c().setTextAlign('justify').run()}><AlignJustify /></B>
        <B nombre="Viñetas" activo={s.ul} onClick={() => c().toggleBulletList().run()}><List /></B>
        <B nombre="Numeración" activo={s.ol} onClick={() => c().toggleOrderedList().run()}><ListOrdered /></B>
        <B nombre="Disminuir sangría" onClick={() => sangria(ed, -1)}><IndentDecrease /></B>
        <B nombre="Aumentar sangría" onClick={() => sangria(ed, 1)}><IndentIncrease /></B>
        <B nombre="Interlineado y espacio entre párrafos" onClick={(e) => menu(e, [
          ...INTERLINEADOS.map((v) => ({ txt: `Interlineado ${v.replace('.', ',')}`, fn: () => c().updateAttributes('paragraph', { interlineado: v }).run() })), '-',
          ...ESPACIOS.map((v) => ({ txt: `Espacio antes ${v.replace('pt', ' pt')}`, fn: () => c().updateAttributes('paragraph', { antes: v }).run() })), '-',
          ...ESPACIOS.map((v) => ({ txt: `Espacio después ${v.replace('pt', ' pt')}`, fn: () => c().updateAttributes('paragraph', { despues: v }).run() })),
        ])}><UnfoldVertical /> ▾</B>
        <B nombre="Cita" activo={s.cita} onClick={() => c().toggleBlockquote().run()}><Quote /></B>
        <Sep />
        <B nombre={brocha ? 'Terminar de copiar formato' : 'Copiar formato (doble clic: varias veces)'} activo={brocha} onClick={(e) => brochear(e.detail > 1)}><Paintbrush /></B>
        <B nombre="Borrar formato" onClick={() => borrarFormato(ed)}><RemoveFormatting /></B>
        <B nombre="Cuadro" activo={s.tabla} onClick={(e) => menu(e, s.tabla ? [
          { txt: 'Fila arriba', fn: () => c().addRowBefore().run() }, { txt: 'Fila abajo', fn: () => c().addRowAfter().run() },
          { txt: 'Columna a la izquierda', fn: () => c().addColumnBefore().run() }, { txt: 'Columna a la derecha', fn: () => c().addColumnAfter().run() },
          { txt: 'Combinar o dividir celdas', fn: () => c().mergeOrSplit().run() }, '-',
          { txt: 'Borrar fila', fn: () => c().deleteRow().run(), danger: true }, { txt: 'Borrar columna', fn: () => c().deleteColumn().run(), danger: true }, { txt: 'Borrar cuadro', fn: () => c().deleteTable().run(), danger: true },
        ] : [2, 3, 4].map((n) => ({ txt: `Cuadro de ${n} columnas`, fn: () => c().insertTable({ rows: 3, cols: n, withHeaderRow: false }).run() })))}><Table /> ▾</B>
        <B nombre="Símbolos" onClick={(e) => menu(e, SIMBOLOS.map((x) => ({ txt: x, fn: () => c().insertContent(x).run() })))}><Omega /> ▾</B>
        <Sep />
        <B nombre="Insertar campo para llenar" onClick={(e) => menu(e, tiposCampo())}><Braces /> Campo</B>
        <B nombre="Insertar dato del estudio" onClick={(e) => menu(e, (Object.keys(CLAVES_DATO) as ClaveDato[]).map((k) => ({ txt: CLAVES_DATO[k], fn: () => ponerCampo({ id: 'c', t: 'dato', k, v: datos[k] ?? null }) })))}><Database /> Dato</B>
        <Sep />
        <B nombre="Buscar y reemplazar (Ctrl+F)" activo={buscar} onClick={() => setBuscar((v) => !v)}><Search /></B>
        <B nombre={completa ? 'Salir de pantalla completa' : 'Pantalla completa'} activo={completa} onClick={() => setCompleta(!completa)}>{completa ? <Minimize2 /> : <Maximize2 />}</B>
        <span className="ml-auto flex-none px-2 text-xs text-muted-foreground tabular-nums">{s.palabras} palabras</span>
      </div>
      {buscar && <Buscar editor={ed} onCerrar={() => setBuscar(false)} />}
    </div>
  );
}

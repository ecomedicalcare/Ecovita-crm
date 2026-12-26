import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import { SECCIONES_INFORME, resolverDatos, separarHoja, unirHoja, type DatosCampo, type FrasePacs, type SeccionInforme, type TextosInforme } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import type { ModoHoja, SeccionRef } from './tipos';
import { deQuill } from './compat';
import { extensionesHoja } from './extensiones';
import { BarraHoja } from './BarraHoja';
import { Indice } from './Indice';
import { MenuFrases } from './MenuFrases';

/**
 * inf-2 (plan-informe-pacs §A1): la hoja única del informe con TipTap. Se abre con las 4 secciones guardadas (pasadas
 * desde Quill si hace falta) y los datos del estudio llenos, y entrega otra vez las 4 secciones: el guardado, el PDF,
 * las versiones, la IA y las plantillas siguen igual. `seccion(k)` da a la IA y a las plantillas el mismo trato de
 * antes (leer o reemplazar una sección). En `modo="plantilla"` (inf-3) los campos se arman en vez de llenarse.
 */
export interface HojaRef { textos: () => TextosInforme; seccion: (k: SeccionInforme) => SeccionRef; editor: () => Editor | null }
interface P { inicial: Partial<TextosInforme>; datos: DatosCampo; soloLectura?: boolean; alCambiar?: () => void; etiqueta?: string; modo?: ModoHoja;
  /** inf-4: frases que se abren con «/» (las de la modalidad del estudio y de la sección del cursor). */
  frases?: readonly FrasePacs[]; modalidad?: string | null }

const preparar = (h: string, d: DatosCampo) => resolverDatos(deQuill(h), d);

/** Desde dónde hasta dónde va el contenido de una sección (después de su título, hasta el título siguiente). */
function tramo(ed: Editor, k: SeccionInforme) {
  let desde = -1, hasta = ed.state.doc.content.size;
  ed.state.doc.forEach((n, pos) => {
    if (n.type.name !== 'tituloSeccion') return;
    if (desde >= 0 && hasta === ed.state.doc.content.size && pos > desde) hasta = pos;
    if (n.attrs.seccion === k) desde = pos + n.nodeSize;
  });
  return desde < 0 ? null : { desde, hasta };
}

export const EditorHoja = forwardRef<HojaRef, P>(function EditorHoja({ inicial, datos, soloLectura = false, alCambiar, etiqueta = 'Informe', modo = 'informe', frases, modalidad }, ref) {
  const cb = useRef(alCambiar); cb.current = alCambiar;
  const [completa, setCompleta] = useState(false);
  const editor = useEditor({
    extensions: extensionesHoja(),
    editable: !soloLectura,
    content: preparar(unirHoja(Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, deQuill(inicial[s.k] ?? '')]))), datos),
    editorProps: { attributes: { class: 'outline-none', 'aria-label': etiqueta, role: 'textbox', 'aria-multiline': 'true', spellcheck: soloLectura ? 'false' : 'true', lang: 'es' } },
    onCreate: ({ editor: e }) => { const s = e.storage.campo; if (s) { s.modo = modo; s.datos = datos; } },
    onUpdate: ({ transaction }) => { if (transaction.docChanged && !transaction.getMeta('carga')) cb.current?.(); },
  });
  useEffect(() => { const s = editor && !editor.isDestroyed ? editor.storage.campo : undefined; if (editor && s) { s.datos = datos; s.modo = modo; editor.setEditable(!soloLectura); } }, [editor, datos, soloLectura, modo]);
  useImperativeHandle(ref, () => ({
    textos: () => (editor ? separarHoja(editor.getHTML()) : (Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, inicial[s.k] ?? ''])) as TextosInforme)),
    editor: () => editor,
    seccion: (k) => ({
      html: () => (editor ? separarHoja(editor.getHTML())[k] : inicial[k] ?? ''),
      cargar: (h) => { const t = editor && tramo(editor, k); if (editor && t) editor.chain().insertContentAt({ from: t.desde, to: t.hasta }, preparar(h, datos) || '<p></p>').run(); },
      foco: () => { const t = editor && tramo(editor, k); if (editor && t) editor.chain().focus().setTextSelection(t.desde + 1).scrollIntoView().run(); },
    }),
  }), [editor, inicial, datos]);
  if (!editor) return null;
  return (
    <div className={cn('grid min-w-0 gap-4', completa && 'fixed inset-0 z-50 content-start overflow-auto bg-background p-4')}>
      {!soloLectura && <BarraHoja editor={editor} completa={completa} setCompleta={setCompleta} />}
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-4">
        <Indice editor={editor} />
        <div className="min-w-0 overflow-x-auto xl:col-span-3">
          <EditorContent editor={editor} className="hoja-informe" />
          {!soloLectura && frases && <MenuFrases editor={editor} frases={frases} modalidad={modalidad} />}
        </div>
      </div>
    </div>
  );
});

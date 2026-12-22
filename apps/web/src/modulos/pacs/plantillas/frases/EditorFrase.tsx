import { forwardRef, useImperativeHandle, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { extensionesFrase } from '../../hoja/extensiones';
import { BarraHoja } from '../../hoja/BarraHoja';
import { deQuill } from '../../hoja/compat';

/**
 * inf-4: el texto de una frase rápida, con la misma barra y los mismos campos que la hoja (los campos se arman, como en
 * una plantilla) pero sin los títulos de las secciones.
 */
export interface EditorFraseRef { html: () => string; vacio: () => boolean }

export const EditorFrase = forwardRef<EditorFraseRef, { inicial: string; alCambiar: () => void }>(function EditorFrase({ inicial, alCambiar }, ref) {
  const [completa, setCompleta] = useState(false);
  const editor = useEditor({
    extensions: extensionesFrase(),
    content: deQuill(inicial) || '<p></p>',
    editorProps: { attributes: { class: 'outline-none min-h-24', 'aria-label': 'Texto de la frase', role: 'textbox', 'aria-multiline': 'true', lang: 'es' } },
    onCreate: ({ editor: e }) => { e.storage.campo.modo = 'plantilla'; e.storage.campo.datos = {}; },
    onUpdate: () => alCambiar(),
  });
  useImperativeHandle(ref, () => ({
    html: () => editor?.getHTML() ?? inicial,
    vacio: () => !editor || (editor.state.doc.textContent.trim() === '' && !editor.getHTML().includes('data-campo')),
  }), [editor, inicial]);
  if (!editor) return null;
  return (
    <div className="grid min-w-0 gap-2">
      <BarraHoja editor={editor} completa={completa} setCompleta={setCompleta} />
      <EditorContent editor={editor} className="hoja-informe" />
    </div>
  );
});

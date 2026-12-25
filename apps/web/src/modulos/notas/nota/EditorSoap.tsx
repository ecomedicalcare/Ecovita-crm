import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import Quill from 'quill';
import '@/estilos/quill.css';

/** Quill deja los menús sin nombre y los botones en inglés: aquí se nombran en español para el lector de pantalla y la ayuda al pasar. */
const HERRAMIENTAS: Record<string, string> = {
  '.ql-header .ql-picker-label': 'Tamaño del texto', '.ql-color .ql-picker-label': 'Color del texto', '.ql-background .ql-picker-label': 'Resaltado',
  'button.ql-bold': 'Negrita', 'button.ql-italic': 'Cursiva', 'button.ql-underline': 'Subrayado', 'button.ql-strike': 'Tachado',
  'button.ql-list[value=ordered]': 'Lista numerada', 'button.ql-list[value=bullet]': 'Lista con viñetas', 'button.ql-indent[value="-1"]': 'Menos sangría',
  'button.ql-indent[value="+1"]': 'Más sangría', 'button.ql-blockquote': 'Cita', 'button.ql-clean': 'Quitar formato',
};
const nombrarHerramientas = (caja: HTMLElement) => Object.entries(HERRAMIENTAS).forEach(([sel, t]) => {
  const e = caja.querySelector(sel); e?.setAttribute('aria-label', t); e?.setAttribute('title', t);
});

/**
 * Editor de cada sección SOAP (Quill 2): título, negrita, cursiva, subrayado, color, listas, sangría,
 * cita y limpiar. Devuelve HTML (la API lo sanea con su lista blanca). `insertar` pone el texto en el cursor o al
 * final y selecciona el primer «___» para completarlo.
 */
export interface EditorSoapRef { html: () => string; texto: () => string; cargar: (h: string) => void; insertar: (t: string) => void; reemplazar: (re: RegExp, nuevo: string) => boolean; foco: () => void }

export const EditorSoap = forwardRef<EditorSoapRef, { inicial: string; alCambiar: (usuario: boolean) => void; soloLectura?: boolean; etiqueta: string }>(function EditorSoap({ inicial, alCambiar, soloLectura, etiqueta }, ref) {
  const caja = useRef<HTMLDivElement>(null), q = useRef<Quill | null>(null), cb = useRef(alCambiar);
  cb.current = alCambiar;
  const cargar = (h: string) => { const x = q.current; if (!x) return; x.setContents(x.clipboard.convert({ html: h || '' }), 'silent'); x.history.clear(); };
  useImperativeHandle(ref, () => ({
    html: () => { const x = q.current; if (!x) return ''; const h = x.getSemanticHTML().replace(/&nbsp;/g, ' '); return h.replace(/<[^>]*>/g, '').trim() ? h : ''; },
    texto: () => q.current?.getText().trim() ?? '',
    cargar: (h) => { cargar(h); cb.current(false); },
    insertar: (t) => {
      const x = q.current; if (!x) return;
      const r = x.getSelection(true), vacio = !x.getText().trim();
      const ini = vacio ? 0 : r && r.length ? r.index : x.getLength() - 1;
      if (r && r.length) x.deleteText(r.index, r.length, 'user');
      if (vacio) x.setText(t, 'user'); else x.insertText(ini, (r && r.length) || ini !== x.getLength() - 1 ? t : `\n${t}`, 'user');
      const desde = vacio ? 0 : ini, hueco = x.getText(desde, t.length + 1).indexOf('___');
      x.setSelection(hueco >= 0 ? desde + hueco : desde + t.length + 1, hueco >= 0 ? 3 : 0, 'user');
    },
    reemplazar: (re, nuevo) => {
      const x = q.current; if (!x) return false;
      const m = re.exec(x.getText()); if (!m) return false;
      x.deleteText(m.index, m[0].length, 'silent'); x.insertText(m.index, nuevo, 'silent'); cb.current(false); return true;
    },
    foco: () => q.current?.focus(),
  }));
  useEffect(() => {
    if (!caja.current || q.current) return;
    const div = document.createElement('div'); caja.current.appendChild(div);
    const x = new Quill(div, { theme: 'snow', readOnly: !!soloLectura, modules: { history: { delay: 600, maxStack: 200 },
      toolbar: soloLectura ? false : [[{ header: [3, false] }], ['bold', 'italic', 'underline', 'strike'], [{ color: [] }, { background: [] }],
        [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }], ['blockquote', 'clean']] } });
    nombrarHerramientas(caja.current);
    x.root.setAttribute('aria-label', etiqueta); x.root.setAttribute('role', 'textbox'); x.root.setAttribute('aria-multiline', 'true');
    q.current = x; cargar(inicial);
    x.on('text-change', (_d, _o, src) => cb.current(src === 'user'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="editor-soap" ref={caja} />;
});

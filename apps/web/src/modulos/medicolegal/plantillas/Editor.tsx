import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Quill, modTablas, ponerHtml, registrarQuill } from '@/lib/quill';
import { marcarTitulos } from './tipos';

/**
 * El editor «tipo Word» de las plantillas (Quill 2, como pacsCrearQuill del CRM) + selector «Título» (<h3>) para los encabezados
 * numerados, que reciben la barra «|» en vivo. Devuelve HTML con listas reales y títulos marcados.
 */
export interface EditorRef { html: () => string; cargar: (h: string) => void; insertar: (t: string) => void }
const FUENTES = ['arial', 'times-new-roman', 'serif', 'monospace'];
const TAMANOS = ['10px', '12px', false, '16px', '18px', '24px'];
registrarQuill(); // registro común: cuadros tipo Word (quill-table-better) y tamaños libres
const RE_NUM = /^\s*\d+\s*[.)]/;

export const Editor = forwardRef<EditorRef, { inicial: string; alCambiar: () => void }>(function Editor({ inicial, alCambiar }, ref) {
  const caja = useRef<HTMLDivElement>(null), q = useRef<Quill | null>(null), cb = useRef(alCambiar);
  cb.current = alCambiar;
  const marcar = () => q.current?.root.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h) => h.classList.toggle('doc-num', RE_NUM.test((h.textContent || '').replace(/ /g, ' '))));
  const cargar = (h: string) => { const x = q.current; if (!x) return; ponerHtml(x, h); marcar(); x.history.clear(); };
  useImperativeHandle(ref, () => ({
    html: () => { const x = q.current; if (!x) return ''; const h = marcarTitulos(x.getSemanticHTML().replace(/&nbsp;/g, ' ')); return h.replace(/<[^>]*>/g, '').trim() === '' && !/<(table|img|hr)/i.test(h) ? '' : h; },
    cargar, insertar: (t) => { const x = q.current; if (!x) return; const r = x.getSelection(true) ?? { index: x.getLength(), length: 0 }; x.insertText(r.index, t, 'user'); x.setSelection(r.index + t.length, 0); x.focus(); },
  }));
  useEffect(() => {
    if (!caja.current || q.current) return;
    const div = document.createElement('div'); caja.current.appendChild(div);
    const x = new Quill(div, { theme: 'snow', placeholder: 'Escribe el contenido del documento…', modules: { ...modTablas(), history: { delay: 600, maxStack: 200 },
      toolbar: { container: [[{ header: [3, false] }], [{ font: FUENTES }, { size: TAMANOS }], ['bold', 'italic', 'underline', 'strike'], [{ color: [] }, { background: [] }],
        [{ script: 'sub' }, { script: 'super' }], [{ align: [] }], [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }], ['blockquote', 'tabla'], ['clean']],
        handlers: { tabla: () => (x.getModule('table-better') as { insertTable: (r: number, c: number) => void }).insertTable(3, 2) } } } });
    const bt = caja.current.querySelector<HTMLButtonElement>('.ql-tabla');
    if (bt) { bt.title = 'Insertar tabla'; bt.setAttribute('aria-label', 'Insertar tabla'); bt.innerHTML = '<svg viewBox="0 0 18 18"><rect class="ql-stroke" x="2" y="3" width="14" height="12" rx="1"/><line class="ql-stroke" x1="2" y1="7" x2="16" y2="7"/><line class="ql-stroke" x1="2" y1="11" x2="16" y2="11"/><line class="ql-stroke" x1="9" y1="3" x2="9" y2="15"/></svg>'; }
    q.current = x; cargar(inicial);
    x.on('text-change', () => { marcar(); cb.current(); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="tpl-quill-wrap editor-dl-quill editor-dl-plantilla" ref={caja} />;
});

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { abrirMenu } from '@/kit';
import { cn } from '@/lib/utils';
import { EN_CELDA, EN_CUADRO, FMT_PARRAFO, FMT_TEXTO, FUENTES, Quill, TAMANOS_PT, leerHtml, modTablas, ponerHtml, registrarQuill } from '@/lib/quill';
import { PanelCuadro, PanelEspaciado, type Rango } from './Paneles';

/**
 * Editor de una sección del informe (pacsCrearQuill del CRM): barra tipo Word (fuente, tamaño en pt, negrita…,
 * sub/superíndice, MAYÚS/minús, color, alineación, listas, interlineado y espaciado, cita, cuadros tipo Word con
 * combinar/dividir celdas, borrar formato y zoom de la hoja). Se ve como la hoja del PDF, también en solo lectura.
 */
export interface EditorPacsRef { html: () => string; cargar: (h: string) => void; foco: () => void }
interface Props { inicial: string; soloLectura?: boolean; placeholder?: string; etiqueta: string; alCambiar?: () => void; alto?: 'sm' | 'md' | 'lg' }
type Q = Quill & { getModule(n: 'table-better'): { cellSelection?: { selectedTds?: HTMLElement[] }; insertTable: (r: number, c: number) => void } };
/** Clase de cada alto y de cada zoom de la hoja (utilidades de estilos/tokens-pacs-informe.css). */
const ALTO = { sm: 'editor-alto-sm', md: 'editor-alto-md', lg: 'editor-alto-lg' } as const;
const ZOOM: Record<string, string> = { '1.25': 'editor-zoom-125', '1.5': 'editor-zoom-150', ajustar: 'editor-ajustar' };
const ZOOMS: [string, string][] = [['1', '100 %'], ['1.25', '125 %'], ['1.5', '150 %'], ['ajustar', 'Ajustar al ancho']];
registrarQuill();

const cambiarCaso = (q: Quill, f: (t: string) => string) => {
  const r = q.getSelection(); if (!r?.length) return;
  const t = q.getText(r.index, r.length), fmt = q.getFormat(r.index, r.length);
  q.deleteText(r.index, r.length, 'user'); q.insertText(r.index, f(t), fmt, 'user'); q.setSelection(r.index, r.length, 'silent');
};
/** «Borrar formato» que no deshace listas ni cuadros; con celdas seleccionadas limpia todas. */
function limpiar(q: Q) {
  const tds = q.getModule('table-better')?.cellSelection?.selectedTds ?? [];
  const texto = Object.fromEntries(FMT_TEXTO.map((f) => [f, null])), parrafo = Object.fromEntries(FMT_PARRAFO.map((f) => [f, null]));
  if (tds.length > 1 || (tds.length && !q.getSelection())) {
    for (const td of tds) { const b = Quill.find(td); if (b && 'offset' in b) { const i = (b as unknown as { offset: (s: unknown) => number; length: () => number }).offset(q.scroll), n = (b as unknown as { length: () => number }).length();
      q.formatText(i, n, texto, 'user'); q.formatLine(i, n, parrafo, 'user'); } }
    return;
  }
  const r = q.getSelection(true); if (!r) return;
  let { index, length } = r;
  if (!length) { const [l, off] = q.getLine(index); if (l) { index -= off; length = Math.max(0, l.length() - 1); } }
  if (length) q.formatText(index, length, texto, 'user');
  q.formatLine(index, Math.max(length, 1), parrafo, 'user'); q.setSelection(r.index, r.length, 'silent');
}

export const EditorPacs = forwardRef<EditorPacsRef, Props>(function EditorPacs({ inicial, soloLectura = false, placeholder = '', etiqueta, alCambiar, alto = 'md' }, ref) {
  const caja = useRef<HTMLDivElement>(null), q = useRef<Q | null>(null), cb = useRef(alCambiar);
  const [panel, setPanel] = useState<{ tipo: 'cuadro' | 'espaciado'; r: Rango } | null>(null), [zoom, setZoom] = useState('1');
  cb.current = alCambiar;
  useImperativeHandle(ref, () => ({
    html: () => (q.current ? leerHtml(q.current) : ''),
    cargar: (h) => { const x = q.current; if (!x) return; ponerHtml(x, h); x.history.clear(); },
    foco: () => q.current?.focus(),
  }));
  useEffect(() => {
    if (!caja.current || q.current) return;
    const div = document.createElement('div'); caja.current.appendChild(div);
    const rango = (x: Quill): Rango => x.getSelection(true) ?? { index: x.getLength() - 1, length: 0 };
    const x = new Quill(div, { theme: 'snow', readOnly: soloLectura, placeholder: soloLectura ? '' : placeholder, modules: soloLectura
      ? { toolbar: { container: document.createElement('div') }, ...modTablas([]) }
      : { history: { delay: 600, maxStack: 200 }, ...modTablas(undefined, { toolbarButtons: { whiteList: [...EN_CUADRO, ...EN_CELDA], singleWhiteList: EN_CELDA } }),
          toolbar: { container: [[{ font: FUENTES }, { size: TAMANOS_PT }], ['bold', 'italic', 'underline', 'strike'], [{ script: 'sub' }, { script: 'super' }], ['uppercase', 'lowercase'],
            [{ color: [] }, { background: [] }], [{ align: [] }], [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }], ['espaciado'], ['blockquote'], ['cuadro'], ['clean'], ['hoja']],
          handlers: { uppercase: () => cambiarCaso(x, (t) => t.toLocaleUpperCase('es')), lowercase: () => cambiarCaso(x, (t) => t.toLocaleLowerCase('es')), clean: () => limpiar(x as Q),
            espaciado: () => setPanel({ tipo: 'espaciado', r: rango(x) }), cuadro: () => setPanel({ tipo: 'cuadro', r: rango(x) }),
            hoja: () => { const b = caja.current?.querySelector<HTMLElement>('.ql-hoja'); if (b) abrirMenu(b, ZOOMS.map(([v, t]) => ({ txt: t, ico: v === zoomRef.current ? 'check' : 'zoom-in', fn: () => setZoom(v) }))); } } } } }) as Q;
    x.root.setAttribute('spellcheck', soloLectura ? 'false' : 'true'); x.root.setAttribute('lang', 'es'); x.root.setAttribute('aria-label', etiqueta);
    caja.current.querySelectorAll<HTMLButtonElement>('.ql-toolbar button').forEach((b) => { const n = TIPS[[...b.classList].find((c) => c.startsWith('ql-'))?.slice(3) ?? '']; if (n) { b.title = n; b.setAttribute('aria-label', n); } });
    q.current = x; ponerHtml(x, inicial); x.history.clear();
    x.on('text-change', (_d, _o, src) => { if (src === 'user') cb.current?.(); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  useEffect(() => { q.current?.enable(!soloLectura); }, [soloLectura]);
  return (
    <>
      <div className={cn('editor-informe', ALTO[alto], soloLectura ? 'editor-lectura' : ZOOM[zoom])} ref={caja} />
      {panel && q.current && (panel.tipo === 'cuadro'
        ? <PanelCuadro q={q.current} r={panel.r} onCerrar={() => setPanel(null)} />
        : <PanelEspaciado q={q.current} r={panel.r} onCerrar={() => setPanel(null)} />)}
    </>
  );
});

const TIPS: Record<string, string> = { bold: 'Negrita (Ctrl+B)', italic: 'Cursiva (Ctrl+I)', underline: 'Subrayado (Ctrl+U)', strike: 'Tachado', script: 'Subíndice / superíndice',
  uppercase: 'MAYÚSCULAS', lowercase: 'minúsculas', list: 'Lista', indent: 'Sangría', espaciado: 'Interlineado y espaciado', blockquote: 'Cita', cuadro: 'Insertar cuadro',
  clean: 'Borrar formato', hoja: 'Zoom de la hoja' };

import { useMemo, useState } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { X } from 'lucide-react';
import { clasesBoton } from '@/kit';
import { Input } from '@/components/ui/input';

/**
 * inf-2 (plan §A2): buscar y reemplazar dentro de la hoja (Ctrl+F). Busca sin distinguir mayúsculas; «Siguiente» elige
 * la próxima coincidencia; «Reemplazar todo» lo hace en un solo paso (se deshace con Ctrl+Z). Los títulos y los campos
 * no se tocan: solo el texto escrito.
 */
function coincidencias(ed: Editor, q: string) {
  const out: { a: number; b: number }[] = [];
  if (!q) return out;
  const buscar = q.toLocaleLowerCase('es');
  ed.state.doc.descendants((n, pos) => {
    if (!n.isText || !n.text) return;
    const t = n.text.toLocaleLowerCase('es');
    for (let i = t.indexOf(buscar); i >= 0; i = t.indexOf(buscar, i + buscar.length)) out.push({ a: pos + i, b: pos + i + buscar.length });
  });
  return out;
}

export function Buscar({ editor: ed, onCerrar }: { editor: Editor; onCerrar: () => void }) {
  const [q, setQ] = useState(''), [por, setPor] = useState('');
  const version = useEditorState({ editor: ed, selector: ({ editor: e }) => e.state.doc });
  const lista = useMemo(() => coincidencias(ed, q), [ed, q, version]);
  const elegir = () => {
    const desde = ed.state.selection.to, sig = lista.find((x) => x.a >= desde) ?? lista[0];
    if (!sig) return;
    ed.view.dispatch(ed.state.tr.setSelection(TextSelection.create(ed.state.doc, sig.a, sig.b)).scrollIntoView());
  };
  const reemplazar = (todo: boolean) => {
    const objetivo = todo ? lista : lista.filter((x) => x.a === ed.state.selection.from && x.b === ed.state.selection.to);
    if (!objetivo.length) { elegir(); return; }
    const tr = ed.state.tr;
    for (const x of [...objetivo].reverse()) { if (por) tr.insertText(por, x.a, x.b); else tr.delete(x.a, x.b); }
    ed.view.dispatch(tr);
  };
  const ancho = 'h-9 min-w-0 flex-1 basis-40 pointer-coarse:min-h-12';
  return (
    <div role="search" aria-label="Buscar en el informe" className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
      <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar" className={ancho}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); elegir(); } if (e.key === 'Escape') onCerrar(); }} />
      <Input value={por} onChange={(e) => setPor(e.target.value)} placeholder="Reemplazar por" aria-label="Reemplazar por" className={ancho}
        onKeyDown={(e) => { if (e.key === 'Escape') onCerrar(); }} />
      <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">{q ? `${lista.length} encontradas` : ''}</span>
      <button type="button" className={clasesBoton('ghost', 'sm')} disabled={!lista.length} onClick={elegir}>Siguiente</button>
      <button type="button" className={clasesBoton('ghost', 'sm')} disabled={!lista.length} onClick={() => reemplazar(false)}>Reemplazar</button>
      <button type="button" className={clasesBoton('soft', 'sm')} disabled={!lista.length} onClick={() => reemplazar(true)}>Reemplazar todo</button>
      <button type="button" aria-label="Cerrar la búsqueda" className={clasesBoton('ghost', 'sm')} onClick={onCerrar}><X className="size-4" /></button>
    </div>
  );
}

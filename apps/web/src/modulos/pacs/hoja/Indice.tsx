import { useEditorState, type Editor } from '@tiptap/react';
import { SECCIONES_INFORME, llenado, type CampoPacs, type SeccionInforme } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

/**
 * inf-2 (plan §A1): índice de la hoja. Cada sección con cuántos campos le faltan (o ✓ si tiene texto y nada pendiente),
 * la barra de avance de los campos y cómo moverse con el teclado. Tocar una sección lleva a su título. En pantallas
 * chicas va como una fila deslizable arriba de la hoja; desde xl, a la izquierda y fijo al bajar.
 */
type Fila = { k: SeccionInforme; faltan: number; texto: boolean };

function contar(ed: Editor): { filas: Fila[]; total: number; llenos: number } {
  const filas: Fila[] = [];
  let actual: Fila | null = null, total = 0, llenos = 0;
  ed.state.doc.forEach((n) => {
    if (n.type.name === 'tituloSeccion') { actual = { k: n.attrs.seccion as SeccionInforme, faltan: 0, texto: false }; filas.push(actual); return; }
    if (!actual) return;
    const f: Fila = actual;
    if (n.textContent.trim()) f.texto = true;
    n.descendants((x) => {
      if (x.type.name !== 'campo' || !x.attrs.campo) return;
      total++; f.texto = true;
      if (llenado(x.attrs.campo as CampoPacs)) llenos++; else f.faltan++;
    });
  });
  return { filas, total, llenos };
}

export function Indice({ editor }: { editor: Editor }) {
  const r = useEditorState({ editor, selector: ({ editor: e }) => contar(e), equalityFn: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  const ir = (k: SeccionInforme) => {
    const h = editor.view.dom.querySelector<HTMLElement>(`[data-titulo="${k}"]`);
    h?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    let pos = -1; editor.state.doc.forEach((n, p) => { if (n.type.name === 'tituloSeccion' && n.attrs.seccion === k) pos = p + n.nodeSize + 1; });
    if (pos > 0) editor.chain().focus().setTextSelection(pos).run();
  };
  return (
    <nav aria-label="Secciones del informe" className="min-w-0 xl:sticky xl:top-4 xl:rounded-xl xl:border xl:border-border xl:bg-card xl:p-4">
      <h3 className="mb-2 hidden text-xs font-semibold tracking-wide text-muted-foreground uppercase xl:block">Secciones</h3>
      <ol className="m-0 flex list-none gap-2 overflow-x-auto p-0 xl:flex-col">
        {r.filas.map((f, i) => {
          const sec = SECCIONES_INFORME.find((s) => s.k === f.k);
          return (
            <li key={f.k} className="flex-none">
              <button type="button" onClick={() => ir(f.k)} className={cn('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm whitespace-nowrap text-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-12',
                'max-xl:border max-xl:border-border max-xl:bg-card')}>
                <span className="tabular-nums text-muted-foreground">{i + 1}</span>{sec?.t.replace(' empleada', '').replace(' diagnóstica', '')}
                {f.faltan > 0 ? <span className="ml-auto rounded-full bg-aviso/15 px-2 text-xs font-semibold text-aviso-texto" aria-label={`faltan ${f.faltan}`}>{f.faltan}</span>
                  : f.texto ? <span className="ml-auto text-ok-texto [&>svg]:size-4" aria-label="completa"><Icono n="check" /></span>
                  : <span className="ml-auto text-muted-foreground" aria-label="vacía">—</span>}
              </button>
            </li>
          );
        })}
      </ol>
      {r.total > 0 && (
        <div className="mt-4 hidden gap-2 border-t border-border pt-4 text-xs text-muted-foreground xl:grid">
          <span>Campos completos {r.llenos} de {r.total}</span>
          <Progress value={(r.llenos / r.total) * 100} aria-label="Avance de los campos" />
          <span><kbd className="rounded border border-border px-1">Tab</kbd> siguiente campo · <kbd className="rounded border border-border px-1">⇧ Tab</kbd> anterior</span>
        </div>
      )}
    </nav>
  );
}

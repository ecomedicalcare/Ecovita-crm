import { useEffect, useMemo, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { SECCIONES_INFORME, camposDe, frasesPara, idCampo, mapearCampos, resolverDatos, type FrasePacs } from '@ecovita/shared';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { atajoEnCursor } from './atajos';
import { deQuill } from './compat';
import { irACampo } from './extensiones';

/**
 * inf-4 (plan-informe-pacs §B): al escribir «/» se abre la lista de frases de la modalidad y de la sección del cursor;
 * se sigue escribiendo para filtrar, ↑ ↓ para elegir, Enter o Tab para insertar y Esc para cerrar. La frase reemplaza
 * «/atajo»; sus campos reciben un id libre, los datos del estudio se llenan y el cursor va al primer campo por llenar.
 */
type Atajo = NonNullable<ReturnType<typeof atajoEnCursor>>;
const textoPlano = (h: string) => (new DOMParser().parseFromString(h, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim();
const NOMBRE_SEC = Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, s.t])) as Record<string, string>;

export function insertarFrase(ed: Editor, f: FrasePacs, a: { desde: number; hasta: number }) {
  const usados = new Set(camposDe(ed.getHTML()).map((c) => c.id));
  const html = mapearCampos(f.html, (c) => { const id = idCampo(usados); usados.add(id); return { ...c, id }; });
  ed.chain().focus().insertContentAt({ from: a.desde, to: a.hasta }, resolverDatos(deQuill(html), ed.storage.campo.datos) || '').run();
  const fin = ed.state.selection.from;
  if (camposDe(html).length && ed.commands.setTextSelection(a.desde) && irACampo(ed, false, true) && ed.state.selection.from < fin) return;
  ed.commands.setTextSelection(fin);
}

export function MenuFrases({ editor, frases, modalidad }: { editor: Editor; frases: readonly FrasePacs[]; modalidad?: string | null }) {
  const [a, setA] = useState<Atajo | null>(null);
  const [i, setI] = useState(0);
  const cerrado = useRef<number | null>(null);
  useEffect(() => {
    const ver = () => {
      const x = editor.isFocused ? atajoEnCursor(editor) : null;
      if (!x || x.desde !== cerrado.current) cerrado.current = null;
      setA(x && cerrado.current == null ? x : null);
    };
    editor.on('transaction', ver); editor.on('blur', ver);
    return () => { editor.off('transaction', ver); editor.off('blur', ver); };
  }, [editor]);
  const lista = useMemo(() => (a ? frasesPara(frases, { consulta: a.consulta, modalidad, seccion: a.seccion }) : []), [a, frases, modalidad]);
  useEffect(() => setI(0), [a?.consulta, a?.desde]);
  const elegir = (f: FrasePacs | undefined) => { if (f && a) { insertarFrase(editor, f, a); setA(null); } };
  const teclas = useRef<(k: string) => boolean>(() => false);
  teclas.current = (k) => {
    if (!a) return false;
    if (k === 'salir') { cerrado.current = a.desde; setA(null); return true; }
    if (!lista.length) return false;
    if (k === 'abajo') setI((n) => (n + 1) % lista.length);
    else if (k === 'arriba') setI((n) => (n - 1 + lista.length) % lista.length);
    else elegir(lista[i]);
    return true;
  };
  // BTN-001: TipTap puede dar un instante un editor ya destruido (sin storage) al montar por navegación interna
  useEffect(() => { const s = editor.isDestroyed ? undefined : editor.storage.frases; if (!s) return; s.teclas = (k) => teclas.current(k); return () => { s.teclas = null; }; }, [editor]);
  const ancla = useMemo(() => ({ current: { getBoundingClientRect: () => {
    try { const c = editor.view.coordsAtPos(a?.desde ?? 0); return new DOMRect(c.left, c.top, 1, c.bottom - c.top); } catch { return new DOMRect(); }
  } } }), [editor, a?.desde]);
  return (
    <Popover open={!!a}>
      <PopoverAnchor virtualRef={ancla} />
      <PopoverContent align="start" className="w-72 p-2" onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}
        onEscapeKeyDown={() => teclas.current('salir')} onInteractOutside={() => setA(null)}>
        <div className="px-2 pt-1 pb-2 text-xs text-muted-foreground">
          Frases{a?.seccion ? ` · ${NOMBRE_SEC[a.seccion]}` : ''} · <kbd>↑</kbd> <kbd>↓</kbd> elegir · <kbd>Enter</kbd> poner · <kbd>Esc</kbd> cerrar
        </div>
        {lista.length ? (
          <ul role="listbox" aria-label="Frases rápidas" className="grid max-h-72 gap-1 overflow-y-auto">
            {lista.map((f, n) => (
              <li key={f.id} role="option" aria-selected={n === i}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(f)} onMouseEnter={() => setI(n)}
                  className={cn('grid min-h-12 w-full gap-0.5 rounded-md px-2 py-1.5 text-left text-sm', n === i ? 'bg-accent text-accent-foreground' : 'hover:bg-muted')}>
                  <span className="flex items-baseline gap-2"><span className="font-mono text-xs text-primary dark:text-primary-claro">/{f.atajo}</span><span className="font-medium">{f.titulo}</span></span>
                  <span className="line-clamp-1 text-xs text-muted-foreground">{textoPlano(f.html)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2 pb-1 text-sm text-muted-foreground">No hay frases con «/{a?.consulta}». Se crean en Plantillas › Frases.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}

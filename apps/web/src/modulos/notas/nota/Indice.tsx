import { useEffect, useRef, useState } from 'react';
import { Anillo, sinMovimiento } from '@/kit';
import { cn } from '@/lib/utils';

/**
 * Índice «Avance de la nota» (el mismo de Evaluación médica): de quién es, cuánto falta y cada sección con su punto de
 * estado; al tocarla se va a ella. En celular y tablet es una barra que se desplaza sola.
 */
export interface Paso { id: string; t: string; ok: boolean; obligatorio?: boolean }
export const irSeccion = (id: string) => document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' });

export function Indice({ pasos, paciente }: { pasos: Paso[]; paciente: string }) {
  const [activa, setActiva] = useState(pasos[0]!.id), lista = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver((ents) => {
      const vis = ents.filter((e) => e.isIntersecting).sort((a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top));
      if (vis[0]) setActiva((vis[0].target as HTMLElement).dataset.sec ?? 'datos');
    }, { rootMargin: '-90px 0px -55% 0px' });
    document.querySelectorAll('section[data-sec]').forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
  useEffect(() => { // solo se desplaza la barra, no la página
    const l = lista.current, b = l?.querySelector<HTMLElement>('[aria-current]');
    if (l && b) l.scrollTo({ left: b.offsetLeft - (l.clientWidth - b.offsetWidth) / 2, behavior: sinMovimiento() ? 'auto' : 'smooth' });
  }, [activa]);
  const hechos = pasos.filter((p) => p.ok).length, faltan = pasos.filter((p) => p.obligatorio && !p.ok).map((p) => p.t.toLowerCase());
  return (
    <aside className="sticky top-16 z-5 min-w-0 rounded-lg border border-border bg-card p-2 shadow-elev-1 xl:top-20 xl:w-72 xl:flex-none xl:p-4" aria-label="Secciones de la nota">
      <p className="m-0 px-2 pb-1 text-sm font-semibold break-words text-foreground xl:px-0 xl:pb-4">{paciente}</p>
      <div className="border-b border-border pb-4 max-xl:hidden">
        <Anillo pct={Math.round((hechos * 100) / pasos.length)} tono={faltan.length ? 'aviso' : 'ok'} centro={`${hechos}/${pasos.length}`} titulo={faltan.length ? 'Faltan datos' : 'Lista para firmar'}
          detalle={faltan.length ? `Para firmar: ${faltan.join(', ')}` : 'Tiene todo lo obligatorio'} />
      </div>
      <ol ref={lista} className="scroll-sutil relative m-0 flex list-none gap-2 overflow-x-auto p-0 max-xl:snap-x xl:mt-4 xl:flex-col xl:gap-0 xl:pointer-coarse:gap-2">
        {pasos.map((p, i) => { const on = activa === p.id; return (
          <li key={p.id} className="flex-none">
            <button type="button" aria-current={on || undefined} onClick={() => irSeccion(p.id)}
              className={cn('flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-2 text-left text-sm whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset pointer-coarse:min-h-12',
                on ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
              <span className="w-5 flex-none text-right text-xs tabular-nums">{i + 1}</span><span className="min-w-0 flex-1">{p.t}</span>
              <span className={cn('size-2 flex-none rounded-full', p.ok ? 'bg-ok' : p.obligatorio ? 'bg-aviso' : 'bg-border')} aria-hidden="true" />
              <span className="sr-only">, {p.ok ? 'completa' : p.obligatorio ? 'falta para firmar' : 'pendiente'}</span>
            </button>
          </li>); })}
      </ol>
    </aside>
  );
}

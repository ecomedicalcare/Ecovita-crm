import { useEffect, useRef, useState } from 'react';
import { SECCIONES_EVAL } from '@ecovita/shared';
import { Anillo, BarraFija, Boton, sinMovimiento, useMedia } from '@/kit';
import { cn } from '@/lib/utils';
import type { EstadoSec } from './avance';
import { irSeccion } from './navegar';
import type { Fe } from './useFormEval';

/**
 * Índice «Avance del formulario»: anillo con el total, cada sección con su punto de estado y la sección en la que se está
 * (en celular y tablet, barra que se desplaza sola). Al tocar una sección se va a ella.
 */
const PUNTO: Record<EstadoSec, string> = { ok: 'bg-ok', medio: 'bg-aviso', vacio: 'bg-border', na: 'border border-dashed border-muted-foreground' };
const DICE: Record<EstadoSec, string> = { ok: 'completa', medio: 'a medias', vacio: 'pendiente', na: 'no aplica' };

export function Indice({ f, paciente }: { f: Fe; paciente: string }) {
  const [activa, setActiva] = useState('datos');
  const lista = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver((ents) => {
      const vis = ents.filter((e) => e.isIntersecting).sort((a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top));
      if (vis[0]) setActiva((vis[0].target as HTMLElement).dataset.sec ?? 'datos');
    }, { rootMargin: '-90px 0px -55% 0px' });
    document.querySelectorAll('section[data-sec]').forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
  // La lista se desplaza sola (solo ella: con scrollIntoView se movía también la página y peleaba con el dedo)
  useEffect(() => {
    const l = lista.current, b = l?.querySelector<HTMLElement>('[aria-current]');
    if (!l || !b) return;
    l.scrollTo({ left: b.offsetLeft - (l.clientWidth - b.offsetWidth) / 2, top: b.offsetTop - (l.clientHeight - b.offsetHeight) / 2, behavior: sinMovimiento() ? 'auto' : 'smooth' });
  }, [activa]);
  const pct = f.prog.pct, faltan = SECCIONES_EVAL.filter(([id]) => ['vacio', 'medio'].includes(f.estado(id)[0])).length;
  return (
    <aside className="sticky top-16 z-5 min-w-0 rounded-lg border border-border bg-card p-2 shadow-elev-1 xl:top-20 xl:w-72 xl:flex-none xl:p-4" aria-label="Secciones del formulario">
      {/* De quién es, siempre a la vista: con la página bajada ya no se ve la cabecera (seguridad del paciente) */}
      <p className="m-0 px-2 pb-1 text-sm font-semibold break-words text-foreground xl:px-0 xl:pb-4">{paciente}</p>
      {!f.ro && <div className="border-b border-border pb-4 max-xl:hidden">
        <Anillo pct={pct} tono={pct >= 70 ? 'ok' : 'aviso'} centro={`${pct}%`} titulo="Avance del formulario"
          detalle={faltan > 1 ? `Faltan ${faltan} secciones` : faltan ? 'Falta 1 sección' : 'Lista para firmar'} />
      </div>}
      <ol ref={lista} className="scroll-sutil relative m-0 flex list-none gap-2 overflow-x-auto p-0 max-xl:snap-x xl:mt-4 xl:max-h-indice-eval xl:flex-col xl:gap-0 xl:overflow-x-hidden xl:overflow-y-auto">
        {SECCIONES_EVAL.map(([id, t], i) => { const [est] = f.estado(id), on = activa === id; return (
          <li key={id} className="flex-none">
            <button type="button" aria-current={on || undefined} onClick={() => irSeccion(id)}
              className={cn('flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-2 text-left text-sm whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset pointer-coarse:min-h-12',
                on ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
              <span className="w-5 flex-none text-right text-xs tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 xl:whitespace-normal">{t}</span>
              <span className={cn('size-2 flex-none rounded-full', PUNTO[est])} aria-hidden="true" /><span className="sr-only">, {f.ro && est === 'vacio' ? 'sin datos' : DICE[est]}</span>
            </button>
          </li>); })}
      </ol>
    </aside>
  );
}

const CORTO = 'max-lg:flex-auto max-lg:px-2 xxs:px-1 xxs:text-xs';
const TECLA = 'rounded-sm border border-border px-1 font-sans text-xs';

/** Barra fija: estado de los cambios, Ctrl+S y las acciones de guardar. En el celular, una sola fila (Carlos, 24-dic-2026). */
export function Barra({ f, nuevo, ocupado, guardar, cancelar }: { f: Fe; nuevo: boolean; ocupado: boolean; guardar: (e: 'borrador' | 'finalizado') => void; cancelar: () => void }) {
  const cel = useMedia('(width < 64rem)'); // en celular y tablet, textos cortos y sin ícono: las tres acciones caben en una fila
  return (
    <BarraFija etiqueta="Acciones de la evaluación" clase="max-lg:flex-nowrap max-lg:gap-2">
      <div className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-muted-foreground max-lg:flex-none xxs:hidden" aria-live="polite">
        <span className={cn('size-2 flex-none rounded-full', f.sucio ? 'bg-aviso' : 'bg-ok')} aria-hidden="true" />
        <span className="max-lg:sr-only">{f.sucio ? 'Cambios sin guardar' : nuevo ? 'Evaluación nueva' : 'Sin cambios'}</span>
        <span className="font-normal max-lg:hidden"><kbd className={TECLA}>Ctrl</kbd>+<kbd className={TECLA}>S</kbd> guarda el borrador</span></div>
      <div className="flex min-w-0 items-center gap-2 max-lg:flex-1">
        <Boton variante="ghost" className={CORTO} onClick={cancelar}>Cancelar</Boton>
        <Boton variante="warn" icono={cel ? undefined : 'save'} className={CORTO} disabled={ocupado} onClick={() => guardar('borrador')}>{cel ? 'Guardar' : 'Guardar borrador'}</Boton>
        <Boton variante="ok" icono={cel ? undefined : 'signature'} className={CORTO} disabled={ocupado} onClick={() => guardar('finalizado')}>{cel ? 'Firmar' : 'Completar y firmar'}</Boton>
      </div>
    </BarraFija>
  );
}

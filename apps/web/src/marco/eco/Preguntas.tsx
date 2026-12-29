import { useMemo, useRef, useState } from 'react';
import type { TemaEco } from '@ecovita/shared';
import { Boton, Icono, useDesvanecer } from '@/kit';
import { BuscarEn } from './BuscarEn';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { moduloPorClave } from '../catalogo';
import * as api from './api';

const llano = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** eco-17 (Carlos, 28-dic-2026) · Todo lo que se le puede preguntar a Eco, por módulo y con buscador. Tocar una la contesta. */
export function Preguntas({ modulo, onTocar }: { /** El de la pantalla abierta: sale primero. */ modulo: string | null; onTocar: (t: TemaEco) => void }) {
  const caja = useRef<HTMLElement>(null);
  useDesvanecer(caja, 'y');
  const { datos, error, recargar } = useConsulta(api.CLAVE_PREGUNTAS, api.preguntas, { frescoMs: 5 * 60_000 }), [q, setQ] = useState('');
  const salen = useMemo(() => {
    const busca = llano(q.trim()).split(/\s+/).filter(Boolean), g = datos?.grupos ?? [], en = (t: string) => busca.every((p) => t.includes(p));
    return [...g.filter((x) => x.modulo === modulo), ...g.filter((x) => x.modulo !== modulo)]
      .map((x) => ({ ...x, preguntas: x.preguntas.filter((p) => en(llano(`${x.titulo} ${p.titulo}`)) || p.ejemplos.some((f) => en(llano(f)))) })).filter((x) => x.preguntas.length);
  }, [datos, q, modulo]);
  return (
    <section ref={caja} aria-labelledby="eco-preguntas" className="-mx-1 min-h-0 flex-1 overflow-y-auto max-xs:mx-0 apaisado:mx-0 scroll-oculto max-xs:flex-none max-xs:overflow-visible apaisado:flex-none apaisado:overflow-visible">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-1">
        <div className="flex flex-col gap-2 text-center lg:text-left">
          <h3 id="eco-preguntas" tabIndex={-1} data-eco-foco className="m-0 text-xl font-semibold text-balance text-foreground outline-none">Todo lo que me puedes preguntar</h3>
          <p className="m-0 text-sm text-muted-foreground">{datos ? `${datos.total} respuestas. ` : ''}Toca una, o pregúntamelo con tus palabras.</p>
        </div>
        <BuscarEn valor={q} onCambiar={setQ} etiqueta="Buscar una pregunta" />
        {!datos && !error && <div aria-busy="true" className="flex flex-col gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>}
        {!datos && error && <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm"><p className="m-0">No pude traer la lista.</p><Boton tamano="sm" icono="rotate-ccw" className="pointer-coarse:min-h-12" onClick={() => void recargar()}>Reintentar</Boton></div>}
        {!!datos && !salen.length && <p role="status" className="m-0 text-center text-sm text-muted-foreground">No tengo ninguna con «{q.trim()}». Escríbemela abajo y te la contesto o la aprendo.</p>}
        {salen.map((g) => (
          <div key={g.modulo} className="flex flex-col gap-2">
            <h4 className="m-0 flex items-center gap-2 text-sm font-semibold text-foreground"><Icono n={moduloPorClave.get(g.modulo)?.i ?? (g.modulo === 'basedatos' ? 'database' : 'compass')} className="size-4 text-menta" />{g.titulo}</h4>
            <ul aria-label={`Preguntas de ${g.titulo}`} className="m-0 grid list-none grid-cols-1 gap-2 p-0 md:max-lg:grid-cols-2">
              {g.preguntas.map((p) => (
                <li key={p.id} className="flex min-w-0">
                  <button type="button" data-pregunta={p.id} onClick={() => onTocar(p)} className="min-h-12 w-full min-w-0 cursor-pointer rounded-md border border-border bg-card p-2 text-left text-sm break-words text-foreground transition-colors duration-150 hover:border-menta focus-visible:outline-2 focus-visible:outline-ring">{p.titulo}</button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

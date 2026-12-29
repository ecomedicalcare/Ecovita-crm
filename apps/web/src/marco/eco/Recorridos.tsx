import { useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Icono, useDesvanecer } from '@/kit';
import { BuscarEn } from './BuscarEn';
import { Progress } from '@/components/ui/progress';
import { useAuth } from '@/auth/AuthContext';
import { cn } from '@/lib/utils';
import { moduloDeRuta } from '../catalogo';
import { gruposDe, type Recorrido } from './recorridos';
import { useMisRecorridos } from './recorridos/mios';

const llano = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** eco-3 · Elegir qué módulo recorrer: primero el de la pantalla abierta y luego los grupos del menú. */
export function Recorridos({ onElegir, enPanel }: { onElegir: (clave: string) => void; /** Dentro del panel lateral: una columna, sin el título grande. */ enPanel?: boolean }) {
  const caja = useRef<HTMLElement>(null);
  useDesvanecer(caja, 'y');
  const { usuario } = useAuth(), { pathname } = useLocation(), { datos: mios } = useMisRecorridos(), [q, setQ] = useState('');
  const listos = useMemo(() => new Set<string>(mios?.hechos), [mios]), pendientes = useMemo(() => new Set<string>(mios?.pendientes), [mios]);
  const grupos = useMemo(() => gruposDe({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }, mios), [usuario, mios]);
  const actual = moduloDeRuta(pathname)?.k, aqui = grupos.flatMap((g) => g.items).find((r) => r.clave === actual);
  const todos = grupos.flatMap((g) => g.items), vistos = todos.filter((r) => listos.has(r.clave)).length, busca = llano(q.trim());
  // Los que la clínica pidió hacer y le faltan, arriba y en un solo sitio
  const conPedidos = pendientes.size ? [{ titulo: 'Tu clínica te pide ver', items: todos.filter((r) => pendientes.has(r.clave)) }, ...grupos.map((g) => ({ ...g, items: g.items.filter((r) => !pendientes.has(r.clave)) }))] : grupos;
  const salen = conPedidos.map((g, i) => ({ ...g, items: [...(aqui && !pendientes.has(aqui.clave) && i === (pendientes.size ? 1 : 0) ? [aqui] : []), ...g.items.filter((r) => r !== aqui || pendientes.has(r.clave))].filter((r) => llano(`${r.titulo} ${r.intro}`).includes(busca)) })).filter((g) => g.items.length);
  const boton = (r: Recorrido, marcado = false) => {
    const hecho = listos.has(r.clave);
    return (
      <li key={r.clave} className="flex min-w-0">
        <button type="button" data-recorrido={r.clave} onClick={() => onElegir(r.clave)}
          className={cn('flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border bg-card p-2 text-left text-foreground transition-colors duration-150 hover:border-menta focus-visible:outline-2 focus-visible:outline-ring', marcado ? 'border-menta' : 'border-border')}>
          <span className="grid size-8 flex-none place-items-center rounded-md bg-muted text-menta"><Icono n={r.icono} className="size-4" /></span>
          <span className="flex min-w-0 flex-1 flex-col text-sm font-semibold break-words">{r.titulo}{marcado && <span className="text-xs font-normal text-muted-foreground">Estás aquí</span>}</span>
          {hecho && <span className="flex-none text-menta"><Icono n="check" className="size-4" /><span className="sr-only">Ya lo viste</span></span>}
        </button>
      </li>
    );
  };
  const REJILLA = 'm-0 grid list-none grid-cols-2 gap-2 p-0 max-xs:grid-cols-1 md:max-lg:grid-cols-3 lg:grid-cols-1';
  return (
    <section ref={caja} aria-labelledby="eco-recorridos" className="-mx-1 min-h-0 flex-1 overflow-y-auto max-xs:mx-0 apaisado:mx-0 scroll-oculto max-xs:flex-none max-xs:overflow-visible apaisado:flex-none apaisado:overflow-visible">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-1">
        <div className={cn('flex flex-col gap-2 text-center lg:text-left', enPanel && 'sr-only')}>
          <h3 id="eco-recorridos" tabIndex={-1} data-eco-foco className="m-0 text-xl font-semibold text-balance text-foreground outline-none">¿Qué módulo quieres recorrer?</h3>
          <p className="m-0 text-sm text-muted-foreground">Te lo enseño en su propia pantalla, paso a paso. No cambia nada.</p>
        </div>
        <div className="flex flex-col gap-2">
          <BuscarEn valor={q} onCambiar={setQ} etiqueta="Buscar un recorrido" />
          <p className="m-0 text-xs text-muted-foreground">{vistos} de {todos.length} vistos</p>
          <Progress aria-hidden="true" className="h-1" value={(vistos / Math.max(1, todos.length)) * 100} />
        </div>
        {!salen.length && <p role="status" className="m-0 text-center text-sm text-muted-foreground">No hay recorridos con «{q.trim()}».</p>}
        {salen.map((g) => (
          <div key={g.titulo} className="flex flex-col gap-2">
            <h4 className="m-0 text-xs font-semibold text-muted-foreground">{g.titulo}</h4>
            <ul aria-label={g.titulo} className={REJILLA}>{g.items.map((r) => boton(r, r === aqui))}</ul>
          </div>
        ))}
      </div>
    </section>
  );
}

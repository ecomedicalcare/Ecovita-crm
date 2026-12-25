import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Icono } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { cn } from '@/lib/utils';
import { moduloDeRuta } from '../catalogo';
import { gruposDe, hechos, type Recorrido } from './recorridos';

/** eco-3 · Elegir qué módulo recorrer: primero el de la pantalla abierta y luego los grupos del menú. */
export function Recorridos({ onElegir }: { onElegir: (clave: string) => void }) {
  const { usuario } = useAuth(), { pathname } = useLocation(), [listos] = useState(hechos);
  const grupos = useMemo(() => gruposDe({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  const actual = moduloDeRuta(pathname)?.k, aqui = grupos.flatMap((g) => g.items).find((r) => r.clave === actual);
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
  const REJILLA = 'm-0 grid list-none grid-cols-2 gap-2 p-0 max-xs:grid-cols-1 md:grid-cols-3';
  return (
    <section aria-labelledby="eco-recorridos" className="min-h-0 flex-1 overflow-y-auto scroll-oculto max-xs:flex-none max-xs:overflow-visible apaisado:flex-none apaisado:overflow-visible">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-2">
        <div className="flex flex-col gap-2 text-center">
          <h3 id="eco-recorridos" tabIndex={-1} data-eco-foco className="m-0 text-xl font-semibold text-balance text-foreground outline-none">¿Qué módulo quieres recorrer?</h3>
          <p className="m-0 text-sm text-muted-foreground">Te lo enseño en su propia pantalla, paso a paso. No cambia nada.</p>
        </div>
        {grupos.map((g, i) => ({ ...g, items: [...(aqui && i === 0 ? [aqui] : []), ...g.items.filter((r) => r !== aqui)] })).filter((g) => g.items.length).map((g) => (
          <div key={g.titulo} className="flex flex-col gap-2">
            <h4 className="m-0 text-xs font-semibold text-muted-foreground">{g.titulo}</h4>
            <ul aria-label={g.titulo} className={REJILLA}>{g.items.map((r) => boton(r, r === aqui))}</ul>
          </div>
        ))}
      </div>
    </section>
  );
}

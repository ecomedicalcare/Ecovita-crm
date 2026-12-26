import { useCallback, useState } from 'react';
import { ROLES_INFO } from '@ecovita/shared';
import { Boton, Buscador, Icono, PestanasGoo, Seleccion, Vacio, type PestanaGoo } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { Area } from './Area';
import { AREAS, TOTAL, clavesDe, diferencias, encendidos, ponerVarios, type Valores } from './catalogo';

/**
 * Editor de permisos (PermEditor de gestionar-usuarios.js), el mismo para una persona y para la plantilla de un rol.
 * Tres capas separadas, sin cajas dentro de cajas:
 *   1 · Filtros: buscar, «N de M activos · cambios sin guardar · distinto de su plantilla», aplicar plantilla, Todo / Nada.
 *   2 · Pestañas líquidas (PestanasGoo): una por área, con su color, su avance y aviso si tiene cambios sin guardar.
 *   3 · El área elegida: su cabecera y las tarjetas de sus módulos. Al buscar, salen todas las áreas que coinciden.
 * Respeta las dependencias del catálogo. Controlado: el padre guarda `v` e `ini` y recibe los cambios por `onCambiar`.
 */
interface Props {
  v: Valores;
  ini: Valores;
  onCambiar: (v: Valores) => void;
  /** Plantilla de su rol, para decir cuántos difieren (solo en el de una persona). */
  referencia?: Valores | null;
  /** Plantillas de los roles: muestra «Aplicar plantilla» (solo en el de una persona). */
  plantillas?: Record<string, Valores> | null;
  rolInicial?: string;
  /** Dentro de un modal: la barra de filtros queda fija arriba al desplazarse. */
  fija?: boolean;
}

export function EditorPermisos({ v, ini, onCambiar, referencia, plantillas, rolInicial, fija }: Props) {
  const [q, setQ] = useState('');
  const [rol, setRol] = useState(rolInicial && plantillas?.[rolInicial] ? rolInicial : 'editor');
  const [area, setArea] = useState(AREAS[0]!.g);
  const poner = useCallback((ks: string[], si: boolean) => onCambiar(ponerVarios(v, ks, si)), [v, onCambiar]);
  const todas = clavesDe(AREAS.flatMap((a) => a.mods));
  const on = encendidos(v, todas);
  const dif = diferencias(v, ini);
  const difRef = referencia ? diferencias(v, referencia) : 0;
  const busca = q.trim().toLowerCase();
  const visibles = AREAS.filter((a) => a.mods.some((m) => m.p.some((p) => !busca || `${p.l} ${p.d ?? ''} ${m.l} ${a.l}`.toLowerCase().includes(busca))));
  const pestanas: PestanaGoo[] = AREAS.map((a) => {
    const ks = clavesDe(a.mods);
    const cambios = ks.some((k) => !!v[k] !== !!ini[k]);
    return { valor: a.g, etiqueta: a.l, icono: a.ico, color: a.c, contador: `${encendidos(v, ks)}/${a.n}`, aviso: cambios ? 'warn' : undefined };
  });

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 *:min-w-0">
      <div role="search" aria-label="Buscar y elegir permisos" className={cn('flex flex-wrap items-center gap-x-4 gap-y-2',
        fija && '-mx-6 -mt-6 sticky -top-6 z-10 bg-card/95 px-6 py-4 shadow-sm backdrop-blur-md max-md:-mx-4 max-md:-mt-4 max-md:-top-4 max-md:px-4 max-md:py-3')}>
        <Buscador valor={q} onCambiar={setQ} placeholder="Buscar un permiso…" etiqueta="Buscar permiso" clase="basis-64" />
        <span className="inline-flex flex-wrap items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
          <span><b className="text-base text-foreground tabular-nums">{on}</b> de {TOTAL} activos</span>
          {dif > 0 && <Insignia tono="aviso">{dif} sin guardar</Insignia>}
          {referencia && !dif && <Insignia>{difRef ? `${difRef} distinto(s) de su plantilla` : 'igual a su plantilla'}</Insignia>}
        </span>
        {plantillas && (
          <div className="flex flex-wrap items-center gap-2">
            <Seleccion aria-label="Plantilla" className="w-40" valor={rol} onCambiar={setRol} opciones={Object.keys(plantillas).map((k) => ({ valor: k, etiqueta: ROLES_INFO[k]?.[0] ?? k }))} />
            <Boton variante="soft" tamano="sm" icono="wand-sparkles" onClick={() => onCambiar({ ...(plantillas[rol] ?? {}) })}>Aplicar plantilla</Boton>
          </div>
        )}
        <div className="flex items-center gap-2 max-md:ml-auto">
          <Boton tamano="sm" icono="check-check" onClick={() => poner(todas, true)}>Todo</Boton>
          <Boton tamano="sm" icono="x" onClick={() => poner(todas, false)}>Nada</Boton>
        </div>
      </div>

      {busca ? (
        <div className="grid gap-8">
          {visibles.length > 0 && <p className="m-0 flex items-center gap-2 text-xs text-muted-foreground [&_svg]:size-4"><Icono n="search" /> Coincidencias en {visibles.length} área(s)</p>}
          {visibles.map((a) => <Area key={a.g} a={a} v={v} ini={ini} q={busca} onPoner={poner} titulo />)}
          {!visibles.length && <Vacio icono="search-x" titulo="Ningún permiso coincide con la búsqueda." />}
        </div>
      ) : (
        <PestanasGoo pestanas={pestanas} activa={area} onCambiar={setArea} etiqueta="Áreas de permisos"
          paneles={Object.fromEntries(AREAS.map((a) => [a.g, <Area key={a.g} a={a} v={v} ini={ini} q="" onPoner={poner} />]))} />
      )}
    </div>
  );
}

import { useCallback, useState } from 'react';
import { ROLES_INFO } from '@ecovita/shared';
import { Boton, Icono, PestanasGoo, Vacio, type PestanaGoo } from '@/kit';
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
}

export function EditorPermisos({ v, ini, onCambiar, referencia, plantillas, rolInicial }: Props) {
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
    <div className="eco-gu-perm">
      <div className="eco-gu-perm__tools" role="search">
        <div className="ck-search eco-gu-perm__search">
          <Icono n="search" />
          <input type="search" className="ck-input" placeholder="Buscar un permiso…" aria-label="Buscar permiso" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="eco-gu-perm__count" aria-live="polite">
          <b>{on}</b> de {TOTAL} activos
          {dif > 0 && <span className="is-cambio">{dif} sin guardar</span>}
          {referencia && !dif && <span>{difRef ? `${difRef} distinto(s) de su plantilla` : 'igual a su plantilla'}</span>}
        </span>
        {plantillas && (
          <div className="eco-gu-perm__tpl">
            <select className="ck-select" aria-label="Plantilla" value={rol} onChange={(e) => setRol(e.target.value)}>
              {Object.keys(plantillas).map((k) => <option key={k} value={k}>{ROLES_INFO[k]?.[0] ?? k}</option>)}
            </select>
            <Boton variante="soft" tamano="sm" icono="wand-sparkles" onClick={() => onCambiar({ ...(plantillas[rol] ?? {}) })}>Aplicar plantilla</Boton>
          </div>
        )}
        <div className="eco-gu-perm__all">
          <Boton tamano="sm" icono="check-check" onClick={() => poner(todas, true)}>Todo</Boton>
          <Boton tamano="sm" icono="x" onClick={() => poner(todas, false)}>Nada</Boton>
        </div>
      </div>

      {busca ? (
        <div className="eco-gu-perm__res">
          <p className="ck-hint"><Icono n="search" /> {visibles.length ? `Coincidencias en ${visibles.length} área(s)` : ''}</p>
          {visibles.map((a) => <Area key={a.g} a={a} v={v} ini={ini} q={busca} onPoner={poner} titulo />)}
          {!visibles.length && <Vacio icono="search-x" titulo="Ningún permiso coincide con la búsqueda." />}
        </div>
      ) : (
        <PestanasGoo pestanas={pestanas} activa={area} onCambiar={setArea} etiqueta="Áreas de permisos" className="eco-gu-perm__tabs"
          paneles={Object.fromEntries(AREAS.map((a) => [a.g, <Area key={a.g} a={a} v={v} ini={ini} q="" onPoner={poner} />]))} />
      )}
    </div>
  );
}

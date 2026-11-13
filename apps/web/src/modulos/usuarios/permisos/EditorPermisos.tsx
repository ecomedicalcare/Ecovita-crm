import { useCallback, useState } from 'react';
import { ROLES_INFO } from '@ecovita/shared';
import { Boton, Icono, Vacio } from '@/kit';
import { Area } from './Area';
import { AREAS, TOTAL, clavesDe, diferencias, encendidos, ponerVarios, type Valores } from './catalogo';

/**
 * Editor de permisos (PermEditor de gestionar-usuarios.js), el mismo para una persona y para la plantilla de un rol:
 * buscador, «N de M activos · cambios sin guardar · distinto de su plantilla», aplicar una plantilla, Todo / Nada y la
 * barra de áreas (cada una con su anillo de avance) que lleva a su sección. Respeta las dependencias del catálogo.
 * Controlado: el padre guarda `v` (valores) e `ini` (lo guardado) y recibe los cambios por `onCambiar`.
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
  const [plegadas, setPlegadas] = useState<Record<string, boolean>>({});
  const poner = useCallback((ks: string[], si: boolean) => onCambiar(ponerVarios(v, ks, si)), [v, onCambiar]);
  const todas = clavesDe(AREAS.flatMap((a) => a.mods));
  const on = encendidos(v, todas);
  const dif = diferencias(v, ini);
  const difRef = referencia ? diferencias(v, referencia) : 0;
  const busca = q.trim().toLowerCase();
  const ir = (g: string) => {
    setPlegadas((p) => ({ ...p, [g]: false }));
    const el = document.getElementById(`eco-area-${g}`);
    el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el?.classList.remove('is-foco');
    void el?.offsetWidth;
    el?.classList.add('is-foco');
  };
  const visibles = AREAS.filter((a) => a.mods.some((m) => m.p.some((p) => !busca || `${p.l} ${p.d ?? ''} ${m.l} ${a.l}`.toLowerCase().includes(busca))));

  return (
    <div className="eco-gu-perm">
      <div className="eco-gu-perm__bar">
        <div className="ck-search eco-gu-perm__search">
          <Icono n="search" />
          <input type="search" className="ck-input" placeholder="Buscar un permiso…" aria-label="Buscar permiso" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="eco-gu-perm__count" aria-live="polite">
          <b>{on}</b> de {TOTAL} activos
          {dif > 0 && <> · <span className="is-cambio">{dif} cambio(s) sin guardar</span></>}
          {referencia && !dif && <> · {difRef ? `${difRef} distinto(s) de su plantilla` : 'igual a su plantilla'}</>}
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
          <Boton tamano="sm" onClick={() => poner(todas, true)}>Todo</Boton>
          <Boton tamano="sm" onClick={() => poner(todas, false)}>Nada</Boton>
        </div>
        <nav className="eco-gu-anav" aria-label="Áreas de permisos">
          {AREAS.map((a) => {
            const ks = clavesDe(a.mods);
            const n = encendidos(v, ks);
            const c = ks.filter((k) => !!v[k] !== !!ini[k]).length;
            return (
              <button key={a.g} type="button" className={`eco-gu-anav__chip${c ? ' is-cambio' : ''}${visibles.includes(a) ? '' : ' is-vacia'}`}
                style={{ ['--ac' as string]: a.c, ['--p' as string]: a.n ? Math.round((n * 100) / a.n) : 0 }} title={`${a.l} · ${a.d}`} onClick={() => ir(a.g)}>
                <span className="eco-gu-anav__ring"><span><Icono n={a.ico} /></span></span>
                <span className="eco-gu-anav__t"><b>{a.l}</b><small>{n === 0 ? 'Sin acceso' : `${n}/${a.n}`}</small></span>
              </button>
            );
          })}
        </nav>
      </div>
      {AREAS.map((a, i) => (
        <Area key={a.g} a={a} i={i} v={v} ini={ini} q={busca} plegada={!!plegadas[a.g]} onPlegar={() => setPlegadas((p) => ({ ...p, [a.g]: !p[a.g] }))} onPoner={poner} />
      ))}
      {!visibles.length && <Vacio icono="search-x" titulo="Ningún permiso coincide con la búsqueda." />}
    </div>
  );
}

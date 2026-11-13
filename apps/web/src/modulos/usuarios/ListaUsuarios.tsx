import { useEffect, useRef, useState } from 'react';
import type { AccionUsuario, FilaUsuario as Fila, ListaUsuarios as Datos } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { FilaError, FilasCargando, FilaVacia, Icono } from '@/kit';
import type { FiltrosLista } from './api';
import { FilaUsuario } from './FilaUsuario';

/**
 * Pestaña Usuarios (GU.lista): buscador (atajo «/»), rol, chips de estado (todos, activos, inactivos, bloqueados), la
 * tabla y el pie «En vivo»: se actualiza sola cada 30 s si la pestaña está a la vista y no hay ventanas abiertas.
 */
interface Props {
  /** La lista (de la caché: lib/consulta.ts), los filtros (se conservan al salir y volver) y cómo recargar. */
  d: Datos | undefined;
  error: string | null;
  f: FiltrosLista;
  setF: (f: FiltrosLista) => void;
  recargar: () => Promise<void>;
  hacer: (u: Fila, a: AccionUsuario) => void;
  editar: (u: Fila) => void;
  temporal: (u: Fila) => void;
  permisos: (u: Fila) => void;
  papelera: (u: Fila) => Promise<void>;
}
const ESTADOS: [string, string, string, string][] = [
  ['', 'Todos', '', 'var(--ck-acc)'], ['1', 'Activos', 'circle-check', '#059669'], ['0', 'Inactivos', 'circle-pause', '#64748b'], ['bloqueado', 'Bloqueados', 'lock-keyhole', '#dc2626'],
];
const hayCapas = () => !!document.querySelector('.ck-modal-ov.is-open, .ck-menu:not([hidden]), .swal2-container');

export function ListaUsuarios({ d, error, f, setF, recargar, hacer, editar, temporal, permisos, papelera }: Props) {
  const [q, setQ] = useState(f.q);
  const ultima = useRef(Date.now());
  const buscador = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (q.trim() === f.q) return;
    const t = window.setTimeout(() => setF({ ...f, q: q.trim() }), 260);
    return () => window.clearTimeout(t);
  }, [q, f, setF]);
  useEffect(() => void (ultima.current = Date.now()), [d]);
  // En vivo: revisa cada 5 s; recarga si pasaron 30 s, la página está visible y no hay nada abierto encima
  const [, setReloj] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      setReloj((x) => x + 1);
      if (!document.hidden && !hayCapas() && Date.now() - ultima.current > 29_000) {
        ultima.current = Date.now();
        void recargar();
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [recargar]);
  useEffect(() => {
    const al = (e: KeyboardEvent) => {
      if (e.key === '/' && !/input|textarea|select/i.test((document.activeElement as HTMLElement | null)?.tagName ?? '')) {
        e.preventDefault();
        buscador.current?.focus();
      }
    };
    document.addEventListener('keydown', al);
    return () => document.removeEventListener('keydown', al);
  }, []);

  const sg = ultima.current ? Math.round((Date.now() - ultima.current) / 1000) : 0;
  const hace = sg < 10 ? 'ahora' : sg < 60 ? `hace ${sg} s` : `hace ${Math.round(sg / 60)} min`;
  const lista = d?.usuarios ?? [];

  return (
    <div className="eco-pf-pila">
      <div className="ck-card ck-filters">
        <div className="ck-search">
          <Icono n="search" />
          <input ref={buscador} type="search" className="ck-input" placeholder="Nombre, usuario o correo…" autoComplete="off" aria-label="Buscar usuarios" value={q} onChange={(e) => setQ(e.target.value)} />
          <span className="ck-kbd">/</span>
        </div>
        <div className="ck-filters__more">
          <select className="ck-select" aria-label="Rol" value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
            <option value="">Todos los roles</option>
            {Object.entries(ROLES_INFO).map(([k, r]) => <option key={k} value={k}>{r[0]}</option>)}
          </select>
          <div className="ck-chips" role="group" aria-label="Estado">
            {ESTADOS.map(([v, t, i, c]) => (
              <button key={v} type="button" className={`ck-chip${f.estado === v ? ' is-active' : ''}`} style={{ ['--k' as string]: c }} aria-pressed={f.estado === v} onClick={() => setF({ ...f, estado: v })}>
                {i && <Icono n={i} />} {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ck-card ck-tablecard">
        <div className="ck-tablewrap">
          <table className="ck-table eco-gu-table">
            <thead>
              <tr><th>Usuario</th><th>Rol</th><th>Seguridad</th><th>Actividad</th><th>Estado</th><th className="c-act"><span className="sr-only">Acciones</span></th></tr>
            </thead>
            <tbody>
              {error && !d ? <FilaError columnas={6} mensaje={error} onReintentar={() => void recargar()} />
                : !d ? <FilasCargando columnas={6} />
                  : lista.length === 0 ? <FilaVacia columnas={6} icono="users-round" titulo="Ningún usuario coincide" detalle="Prueba con otro nombre o quita los filtros." />
                    : lista.map((u, i) => <FilaUsuario key={u.id} u={u} i={i} yo={d.yo} hacer={hacer} editar={editar} temporal={temporal} permisos={permisos} papelera={papelera} />)}
            </tbody>
          </table>
        </div>
        <div className="ck-pager">
          <div className="ck-pager__info"><b>{lista.length}</b> usuario(s) · {lista.filter((u) => u.activo).length} activo(s)</div>
          <span />
          <span className="ck-live" title="La lista se actualiza sola cada 30 segundos"><span className="ck-live__dot" /><span>En vivo · {hace}</span></span>
        </div>
      </div>
    </div>
  );
}

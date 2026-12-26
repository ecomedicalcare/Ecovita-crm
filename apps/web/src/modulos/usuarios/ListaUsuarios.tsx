import { useEffect, useRef, useState } from 'react';
import type { AccionUsuario, FilaUsuario as Fila, ListaUsuarios as Datos } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { hayCapaAbierta } from '@/kit';
import { Boton, BarraLista, Buscador, Cargando, Lista, Seleccion, Tabla, Vacio } from '@/kit';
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
  panel: (u: Fila) => void;
  papelera: (u: Fila) => Promise<void>;
}
const ESTADOS: [string, string, string][] = [['', 'Todos', ''], ['1', 'Activos', 'circle-check'], ['0', 'Inactivos', 'circle-pause'], ['bloqueado', 'Bloqueados', 'lock-keyhole']];
/** Columnas de la tabla en escritorio: usuario, rol, seguridad, actividad, estado y acciones. */
const COLS = 'minmax(15rem, 1.8fr) minmax(7rem, .8fr) minmax(7rem, .8fr) minmax(0, 1fr) 6rem 9.6rem';

export function ListaUsuarios({ d, error, f, setF, recargar, hacer, editar, temporal, permisos, panel, papelera }: Props) {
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
      if (!document.hidden && !hayCapaAbierta() && Date.now() - ultima.current > 29_000) {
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
    <Lista etiqueta="Usuarios">
        <BarraLista etiqueta="Buscar y filtrar usuarios">
          <Buscador refEntrada={buscador} valor={q} onCambiar={setQ} placeholder="Nombre, usuario o correo…" etiqueta="Buscar usuarios" tecla="/" />
          <Seleccion aria-label="Rol" className="sm:w-48" valor={f.rol} onCambiar={(v) => setF({ ...f, rol: v })} placeholder="Todos los roles"
            opciones={[{ valor: '', etiqueta: 'Todos los roles' }, ...Object.entries(ROLES_INFO).map(([k, r]) => ({ valor: k, etiqueta: r[0] }))]} />
          <div className="flex min-w-0 flex-wrap gap-2" role="group" aria-label="Estado">
            {ESTADOS.map(([v, t, i]) => <Chip key={v} seleccionado={f.estado === v} icono={i || undefined} aria-pressed={f.estado === v} onClick={() => setF({ ...f, estado: v })}>{t}</Chip>)}
          </div>
        </BarraLista>
        {error && !d ? <Vacio error icono="wifi-off" titulo="No se pudo cargar la lista" detalle={error} extra={<Boton tamano="sm" variante="soft" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton>} />
          : !d ? <Cargando clase="p-4" />
            : lista.length === 0 ? <Vacio icono="users-round" titulo="Ningún usuario coincide" detalle="Prueba con otro nombre o quita los filtros." />
              : (
                <Tabla etiqueta="Usuarios" cols={COLS} cabeceras={['Usuario', 'Rol', 'Seguridad', 'Actividad', 'Estado']}>
                  {lista.map((u) => <FilaUsuario key={u.id} u={u} yo={d.yo} hacer={hacer} editar={editar} temporal={temporal} permisos={permisos} panel={panel} papelera={papelera} />)}
                </Tabla>
              )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm text-muted-foreground">
          <span><b className="text-foreground tabular-nums">{lista.length}</b> usuario(s) · {lista.filter((u) => u.activo).length} activo(s)</span>
          <Insignia tono="ok" punto><span title="La lista se actualiza sola cada 30 segundos">En vivo · {hace}</span></Insignia>
        </div>
    </Lista>
  );
}

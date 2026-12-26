import { useState } from 'react';
import type { PermisosResumen } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { Apilado, Boton, Cargando, Icono, Tarjeta, Vacio } from '@/kit';
import { cn } from '@/lib/utils';
import { AYUDA } from '../piezas';
import { useConsulta } from '@/lib/consulta';
import { ModalPermisos } from '../../usuarios/ModalPermisos';
import { baseUsuario, leerPermisos } from './api';

/**
 * Pestaña Permisos (solo en el perfil de otra persona): qué puede hacer, por sección del catálogo, y «Editar permisos»
 * (el mismo editor de Gestión de usuarios).
 */
export function PermisosUsuario({ id, nombre }: { id: number; nombre: string }) {
  const [editar, setEditar] = useState(false);
  const { datos: p, error } = useConsulta<PermisosResumen>(`${baseUsuario(id)}/permisos`, () => leerPermisos(id));
  if (error) return <Vacio icono="shield-alert" titulo="No se pudieron cargar sus permisos" error />;
  if (!p) return <Cargando n={3} />;
  const pct = p.total ? Math.round((p.activos / p.total) * 100) : 0;
  return (
    <Apilado>
      <Aviso tono={p.rol === 'superadmin' ? 'ok' : 'info'} icono="shield-check"
        accion={!p.superadmin && <Boton variante="primary" tamano="sm" icono="key-round" onClick={() => setEditar(true)}>Editar permisos</Boton>}>
        {p.rol === 'superadmin'
          ? 'El superadministrador tiene todos los permisos.'
          : `Tiene ${p.activos} de ${p.total} permisos (${pct} %)${p.difiere ? ` · ${p.difiere} distinto(s) de la plantilla de su rol` : ' · igual a la plantilla de su rol'}.`}
      </Aviso>
      <ModalPermisos u={editar ? { id, nombre } : null} onCerrar={() => setEditar(false)} />
      <div className="grid grid-cols-perfil-permisos items-start gap-4">
        {p.secciones.map((s) => (
          <Tarjeta key={s.clave} como="section" clase={cn('gap-2 border-t-4 border-t-k', !s.activos.length && 'opacity-70')} style={{ ['--k' as string]: s.color }}>
            <header className="flex min-w-0 items-center justify-between gap-2">
              <b className="min-w-0 text-sm text-foreground wrap-anywhere">{s.nombre}</b>
              <Insignia tono={s.activos.length === s.total ? 'ok' : 'neutro'}>{s.activos.length}/{s.total}</Insignia>
            </header>
            <small className={AYUDA}>{s.grupo}</small>
            {s.activos.length ? (
              <ul className="m-0 grid list-none gap-1 p-0 text-sm text-foreground">
                {s.activos.map((a) => <li key={a} className="flex items-start gap-2"><Icono n="check" className="mt-0.5 size-4 flex-none text-k" /> {a}</li>)}
              </ul>
            ) : (
              <p className={AYUDA}>Sin acceso.</p>
            )}
          </Tarjeta>
        ))}
      </div>
    </Apilado>
  );
}

import { useCallback, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import type { DatosPerfil } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Icono, PestanasGoo, Vacio, clasesBoton, type PestanaGoo } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { Cabecera } from '../Cabecera';
import { Resumen } from '../Resumen';
import { Actividad } from '../actividad/Actividad';
import { BasePerfil } from '../base';
import { useAccion } from '../useAccion';
import { DatosUsuario } from './DatosUsuario';
import { PermisosUsuario } from './PermisosUsuario';
import { SeguridadUsuario } from './SeguridadUsuario';
import { baseUsuario, leerUsuario } from './api';

/**
 * Perfil de otra persona = perfil.php?id=X (solo superadministrador): Resumen · Datos (con el rol) · Seguridad (con
 * «Administrar cuenta») · Permisos (solo aquí) · Actividad. Tu propia cuenta se abre en Mi perfil. Ficha: docs/modulos/perfil.md.
 */
const ACENTO = '#4f46e5';
const PESTANAS: PestanaGoo[] = [
  { valor: 'resumen', etiqueta: 'Resumen', icono: 'layout-dashboard', color: ACENTO },
  { valor: 'datos', etiqueta: 'Datos', icono: 'user-round-pen', color: '#0891b2' },
  { valor: 'seguridad', etiqueta: 'Seguridad', icono: 'shield-check', color: '#7c3aed' },
  { valor: 'permisos', etiqueta: 'Permisos', icono: 'key-square', color: '#059669' },
  { valor: 'actividad', etiqueta: 'Actividad', icono: 'activity', color: '#d97706' },
];

export function PaginaUsuario() {
  const { usuario } = useAuth();
  const id = Number(useParams().id);
  const [params] = useSearchParams();
  const inicial = params.get('tab') ?? 'resumen';
  const [tab, setTab] = useState(PESTANAS.some((p) => p.valor === inicial) ? inicial : 'resumen');
  const propia = id === usuario?.id;
  const valido = !propia && Number.isInteger(id) && id > 0;
  const { datos: d, error } = useConsulta<DatosPerfil>(baseUsuario(id), () => leerUsuario(id), { activa: valido });
  // Después de una acción se vuelve a pedir todo lo de esta persona y la lista de usuarios
  const recargar = useCallback(() => invalidar('/api/usuarios'), []);
  const accion = useAccion(recargar);

  if (propia) return <Navigate to="/perfil" replace />;
  if (!Number.isInteger(id) || id <= 0) return <Vacio icono="user-x" titulo="Usuario no encontrado" error />;
  if (error && !d) return <Vacio icono="user-x" titulo="No se pudo cargar el perfil" detalle={error} error />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;

  return (
    <BasePerfil.Provider value={baseUsuario(id)}>
      <div className="ck-page eco-pf" style={{ padding: 0, minHeight: 0, ['--ck-acc' as string]: ACENTO }}>
        <Cabecera d={d}>
          <Link to="/perfil" className={`${clasesBoton('soft', 'sm')} eco-pf-hero__volver`}>
            <Icono n="arrow-left" /> Mi perfil
          </Link>
        </Cabecera>
        <PestanasGoo
          pestanas={PESTANAS}
          activa={tab}
          onCambiar={setTab}
          url="tab"
          etiqueta={`Secciones del perfil de ${d.usuario.nombre || d.usuario.username}`}
          paneles={{
            resumen: <Resumen d={d} irA={setTab} />,
            datos: <DatosUsuario d={d} accion={accion} />,
            seguridad: <SeguridadUsuario d={d} accion={accion} />,
            permisos: <PermisosUsuario id={id} nombre={d.usuario.nombre || d.usuario.username} />,
            actividad: <Actividad />,
          }}
        />
      </div>
    </BasePerfil.Provider>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import type { DatosPerfil } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Icono, PestanasGoo, Vacio, clasesBoton, type PestanaGoo } from '@/kit';
import { ErrorApi } from '@/lib/api';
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
  const [d, setD] = useState<DatosPerfil | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const accion = useAccion(recargar);
  const propia = id === usuario?.id;

  useEffect(() => {
    if (propia || !Number.isInteger(id) || id <= 0) return;
    const ctrl = new AbortController();
    leerUsuario(id, ctrl.signal)
      .then((r) => {
        setD(r);
        setError(null);
      })
      .catch((e: unknown) => !ctrl.signal.aborted && setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar el perfil.'));
    return () => ctrl.abort();
  }, [id, propia, version]);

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
            seguridad: <SeguridadUsuario d={d} accion={accion} version={version} />,
            permisos: <PermisosUsuario id={id} version={version} />,
            actividad: <Actividad version={version} />,
          }}
        />
      </div>
    </BasePerfil.Provider>
  );
}

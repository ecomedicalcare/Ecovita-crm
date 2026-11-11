import { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import type { DatosPerfil } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { PestanasGoo, Vacio, type PestanaGoo } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { leerPerfil } from './api';
import { Cabecera } from './Cabecera';
import { MisDatos } from './MisDatos';
import { Resumen } from './Resumen';
import { Actividad } from './actividad/Actividad';
import { Seguridad } from './seguridad/Seguridad';
import { useAccion } from './useAccion';

/**
 * Mi perfil = perfil.php (tu propio perfil), reestructurado en pestañas del kit: Resumen · Mis datos · Seguridad ·
 * Actividad. El perfil de otra persona (superadmin, con Permisos) es admin/PaginaUsuario (/perfil/:id). Ficha: docs/modulos/perfil.md.
 * Si el rol exige la verificación en dos pasos y falta, el login trae aquí (?configurar_2fa=1#security).
 */
const ACENTO = '#4f46e5';
const PESTANAS: PestanaGoo[] = [
  { valor: 'resumen', etiqueta: 'Resumen', icono: 'layout-dashboard', color: ACENTO },
  { valor: 'datos', etiqueta: 'Mis datos', icono: 'user-round-pen', color: '#0891b2' },
  { valor: 'seguridad', etiqueta: 'Seguridad', icono: 'shield-check', color: '#7c3aed' },
  { valor: 'actividad', etiqueta: 'Actividad', icono: 'activity', color: '#d97706' },
];

export function PaginaPerfil() {
  const { usuario } = useAuth();
  const { hash } = useLocation();
  const [params] = useSearchParams();
  const forzar2fa = params.get('configurar_2fa') === '1' || !!usuario?.pasos.configurar2fa;
  const inicial = params.get('tab') ?? (forzar2fa || hash === '#security' ? 'seguridad' : 'resumen');
  const [tab, setTab] = useState(PESTANAS.some((p) => p.valor === inicial) ? inicial : 'resumen');
  const [d, setD] = useState<DatosPerfil | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const accion = useAccion(recargar);

  useEffect(() => {
    const ctrl = new AbortController();
    leerPerfil(ctrl.signal)
      .then((r) => {
        setD(r);
        setError(null);
      })
      .catch((e: unknown) => !ctrl.signal.aborted && setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar tu perfil.'));
    return () => ctrl.abort();
  }, [version]);

  // Enlaces del CRM (perfil.php?id=X) → /perfil/X (solo superadministrador; la ruta lo exige)
  const ajeno = params.get('id');
  if (ajeno && Number(ajeno) !== usuario?.id && usuario?.rol === 'superadmin') return <Navigate to={`/perfil/${ajeno}`} replace />;
  if (error && !d) return <Vacio icono="user-x" titulo="No se pudo cargar tu perfil" detalle={error} error />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;

  return (
    <div className="ck-page eco-pf" style={{ padding: 0, minHeight: 0, ['--ck-acc' as string]: ACENTO }}>
      <Cabecera d={d} />
      <PestanasGoo
        pestanas={PESTANAS}
        activa={tab}
        onCambiar={setTab}
        url="tab"
        etiqueta="Secciones de tu perfil"
        paneles={{
          resumen: <Resumen d={d} irA={setTab} />,
          datos: <MisDatos d={d} accion={accion} />,
          seguridad: <Seguridad d={d} accion={accion} recargar={recargar} forzar2fa={forzar2fa} version={version} />,
          actividad: <Actividad version={version} />,
        }}
      />
    </div>
  );
}

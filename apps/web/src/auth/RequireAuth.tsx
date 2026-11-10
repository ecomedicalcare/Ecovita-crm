import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { PermisoPedido } from '@ecovita/shared';
import { useAuth } from './AuthContext';

export function RequireAuth({ permiso, soloSuperadmin }: { permiso?: PermisoPedido; soloSuperadmin?: boolean }) {
  const { estado, puede, usuario } = useAuth();
  const loc = useLocation();

  if (estado === 'cargando') {
    return <div className="grid min-h-dvh place-items-center text-texto-suave">Cargando…</div>;
  }
  if (estado === 'anonimo') return <Navigate to="/login" replace state={{ desde: loc.pathname }} />;
  if ((permiso && !puede(permiso)) || (soloSuperadmin && usuario?.rol !== 'superadmin')) {
    return <p className="p-6 text-texto-suave">No tienes permiso para ver esta sección.</p>;
  }
  return <Outlet />;
}

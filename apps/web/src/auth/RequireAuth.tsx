import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { PermisoPedido } from '@ecovita/shared';
import { useAuth } from './AuthContext';
import { empresaElegida } from '@/modulos/login/empresaSesion';

/**
 * Exige sesión (requiereAutenticacion del CRM). Sin sesión, al login con el motivo (?ok=logout / ?error=sesion_expirada).
 * Con un paso obligatorio pendiente (auth_aplicar_flujos), solo deja ver su pantalla:
 *   contraseña temporal o vencida → /cambiar-contrasena · rol que exige 2FA sin activarla → /perfil?configurar_2fa=1 ·
 *   usuario principal que aún no eligió la empresa en esta sesión → /empresa (seleccionarla o crearla).
 */
export function RequireAuth({ permiso, soloSuperadmin }: { permiso?: PermisoPedido | readonly PermisoPedido[]; soloSuperadmin?: boolean }) {
  const { estado, puede, usuario, salida } = useAuth();
  const loc = useLocation();

  if (estado === 'cargando') {
    return <div className="grid min-h-dvh place-items-center text-texto-suave">Cargando…</div>;
  }
  if (estado === 'anonimo') {
    const q = salida === 'logout' ? '?ok=logout' : salida ? `?error=${salida}` : '';
    return <Navigate to={`/login${q}`} replace state={{ desde: loc.pathname }} />;
  }
  const pasos = usuario?.pasos;
  if (pasos?.cambiarPassword && loc.pathname !== '/cambiar-contrasena') return <Navigate to="/cambiar-contrasena" replace />;
  if (!pasos?.cambiarPassword && pasos?.configurar2fa && loc.pathname !== '/perfil') return <Navigate to="/perfil?configurar_2fa=1#security" replace />;
  // Recién activados los dos pasos, se queda ahí hasta guardar los códigos de respaldo: solo se enseñan una vez
  const guardandoCodigos = loc.pathname === '/perfil' && new URLSearchParams(loc.search).get('configurar_2fa') === '1';
  if (!pasos?.cambiarPassword && !pasos?.configurar2fa && pasos?.elegirEmpresa && !empresaElegida() && loc.pathname !== '/empresa' && !guardandoCodigos)
    return <Navigate to="/empresa" replace state={{ desde: loc.pathname + loc.search }} />;
  // Con una lista basta con tener alguno (p. ej. Contactos: facturas, inventario o contabilidad)
  const ok = !permiso || (typeof permiso === 'string' ? puede(permiso) : permiso.some((x) => puede(x)));
  if (!ok || (soloSuperadmin && usuario?.rol !== 'superadmin')) {
    return <p className="p-6 text-texto-suave">No tienes permiso para ver esta sección.</p>;
  }
  return <Outlet />;
}

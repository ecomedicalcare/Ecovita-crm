import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { Vacio } from '@/kit';
import { moduloDeRuta, puedeVer } from './catalogo';

/**
 * Módulo del menú que todavía no existe en Ecognia: se avisa que llega pronto, sin abrir otro sistema (lim-1b, Carlos
 * 10-dic-2026). Se respeta el permiso del módulo. Una ruta que no es de ningún módulo vuelve al inicio.
 */
export function PaginaPendiente() {
  const { pathname } = useLocation();
  const { usuario } = useAuth();
  const m = moduloDeRuta(pathname);
  if (!m || m.soon || !m.u) return <Navigate to="/" replace />;
  const puede = puedeVer(m, { permisos: usuario?.permisos ?? [], rol: usuario?.rol });

  return (
    <div className="ck-card mx-auto my-8 max-w-160 p-6">
      {puede ? (
        <Vacio icono={m.i} titulo={`${m.l} llega pronto`} detalle="Este módulo todavía se está construyendo en Ecognia." />
      ) : (
        <Vacio icono="lock" titulo="Sin acceso" detalle="Tu usuario no tiene permiso para abrir este módulo. Si lo necesitas, pídelo a un administrador (Usuarios → Permisos)." />
      )}
    </div>
  );
}

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { BotonEnlace, Vacio } from '@/kit';
import { paginaCrmPendiente } from '@/lib/crm-pendiente';
import { moduloDeRuta, pantallaCrm, puedeVer } from './catalogo';

/**
 * Módulo del menú que todavía no se migró: mientras conviven, se sigue usando en el CRM actual (misma base de datos).
 * Se respeta el permiso del módulo, igual que si se abriera en el CRM. Una ruta que no es de ningún módulo vuelve al inicio.
 */
export function PaginaPendiente() {
  const { pathname, search } = useLocation();
  const { usuario } = useAuth();
  const m = moduloDeRuta(pathname);
  if (!m || m.soon || !m.u) return <Navigate to="/" replace />;
  const puede = puedeVer(m, { permisos: usuario?.permisos ?? [], rol: usuario?.rol });

  return (
    <div className="ck-card" style={{ padding: '1.5rem', maxWidth: 640, margin: '2rem auto' }}>
      {puede ? (
        <Vacio
          icono={m.i}
          titulo={`${m.l} todavía está en el CRM actual`}
          detalle="Este módulo se está migrando a la plataforma nueva. Mientras tanto, ábrelo en el CRM: usa la misma información."
          extra={
            <div style={{ marginTop: '1rem' }}>
              <BotonEnlace variante="primary" icono="external-link" href={paginaCrmPendiente(pantallaCrm(m, search)) ?? undefined} target="_blank" rel="noopener">
                Abrir {m.l} en el CRM
              </BotonEnlace>
            </div>
          }
        />
      ) : (
        <Vacio icono="lock" titulo="Sin acceso" detalle="Tu usuario no tiene permiso para abrir este módulo. Si lo necesitas, pídelo a un administrador (Usuarios → Permisos)." />
      )}
    </div>
  );
}

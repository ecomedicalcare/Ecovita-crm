import type { DatosPerfil } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Insignia } from '@/components/ecognia/Insignias';
import { Tarjeta } from '@/kit';
import { etiquetaRol } from '@/marco/catalogo';
import { Burbuja } from '@/marco/cuenta/Burbuja';
import { fechaHora } from './formato';

/**
 * Cabecera de Mi perfil (perfil.php › pf-hero): foto o iniciales, nombre, usuario, rol, estado, último acceso y la píldora
 * «Asistente IA / Sin asistente IA» según puede_usar_eco.
 */
export function Cabecera({ d, children }: { d: DatosPerfil; children?: React.ReactNode }) {
  const { puede } = useAuth();
  const u = d.usuario;
  const eco = d.admin ? d.admin.eco : puede('puede_usar_eco'); // perfil ajeno: sus permisos, no los tuyos
  return (
    <Tarjeta libre como="header" clase="flex flex-wrap items-center gap-4 p-6 max-sm:p-4">
      <Burbuja nombre={u.nombre || u.username} foto={u.foto} punto tamano="size-16 text-xl" />
      <div className="min-w-0 flex-1 basis-56">
        <h1 className="m-0 text-2xl font-extrabold text-foreground wrap-anywhere">{u.nombre || u.username}</h1>
        <p className="mt-0.5 mb-2 text-sm text-muted-foreground wrap-anywhere">
          @{u.username} · {u.email}
        </p>
        <div className="flex flex-wrap gap-2">
          <Insignia icono="shield">{etiquetaRol(u.rol)}</Insignia>
          <Insignia tono={u.activo ? 'ok' : 'peligro'} icono={u.activo ? 'circle-check' : 'circle-x'}>{u.activo ? 'Activo' : 'Inactivo'}</Insignia>
          <span title={u.ipUltimoAcceso ? `Desde la red ${u.ipUltimoAcceso}` : undefined}><Insignia icono="clock">Último acceso: {fechaHora(u.ultimoAcceso)}</Insignia></span>
          <span title={eco ? 'Puede usar el asistente' : 'No tiene acceso al asistente'}><Insignia tono={eco ? 'ok' : 'neutro'} icono="radio">{eco ? 'Asistente IA' : 'Sin asistente IA'}</Insignia></span>
        </div>
      </div>
      {children}
    </Tarjeta>
  );
}

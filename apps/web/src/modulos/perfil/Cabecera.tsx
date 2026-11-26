import type { DatosPerfil } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Icono } from '@/kit';
import { etiquetaRol } from '@/marco/catalogo';
import { Burbuja } from '@/marco/cuenta/Burbuja';
import { fechaHora } from './formato';
import '@/kit/estilos/modulos/pacientes-form.css';

/**
 * Cabecera de Mi perfil (perfil.php › pf-hero): foto o iniciales, nombre, usuario, rol, estado, último acceso y la píldora
 * «Eco IA / Sin Eco IA» según puede_usar_eco.
 */
export function Cabecera({ d, children }: { d: DatosPerfil; children?: React.ReactNode }) {
  const { puede } = useAuth();
  const u = d.usuario;
  const eco = d.admin ? d.admin.eco : puede('puede_usar_eco'); // perfil ajeno: sus permisos, no los tuyos
  return (
    <header className="ck-card eco-pf-hero">
      <div className="eco-pf-hero__foto">
        <Burbuja nombre={u.nombre || u.username} foto={u.foto} punto />
      </div>
      <div className="eco-pf-hero__txt">
        <h1>{u.nombre || u.username}</h1>
        <p>
          @{u.username} · {u.email}
        </p>
        <div className="ck-facts">
          <span className="ck-fact">
            <Icono n="shield" /> {etiquetaRol(u.rol)}
          </span>
          <span className={`ck-fact ${u.activo ? 'ck-fact--ok' : 'ck-fact--danger'}`}>
            <Icono n={u.activo ? 'circle-check' : 'circle-x'} /> {u.activo ? 'Activo' : 'Inactivo'}
          </span>
          <span className="ck-fact" title={u.ipUltimoAcceso ? `Desde la red ${u.ipUltimoAcceso}` : undefined}>
            <Icono n="clock" /> Último acceso: {fechaHora(u.ultimoAcceso)}
          </span>
          <span className={`ck-fact ${eco ? 'ck-fact--ok' : ''}`} title={eco ? 'Puede usar el asistente Eco' : 'No tiene acceso al asistente Eco'}>
            <Icono n="radio" /> {eco ? 'Eco IA' : 'Sin Eco IA'}
          </span>
        </div>
      </div>
      {children}
    </header>
  );
}

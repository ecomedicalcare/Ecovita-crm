import type { DatosPerfil } from '@ecovita/shared';
import { Icono } from '@/kit';
import type { useAccion } from '../useAccion';
import { Chequeo } from './Chequeo';
import { TarjetaDosPasos } from './TarjetaDosPasos';
import { TarjetaPassword } from './TarjetaPassword';

/**
 * Pestaña Seguridad (tab-security), ordenada: aviso si el rol exige la verificación y falta → chequeo → contraseña y
 * verificación en dos pasos. Sesiones, dispositivos e intentos fallidos llegan en perfil-2.
 */
export function Seguridad({ d, accion, recargar, forzar2fa }: { d: DatosPerfil; accion: ReturnType<typeof useAccion>; recargar: () => void; forzar2fa: boolean }) {
  return (
    <div className="eco-pf-pila">
      {forzar2fa && !d.seguridad.dosPasos && (
        <p className="eco-pf-aviso is-warn">
          <Icono n="shield-alert" />
          <span>
            <b>Configura la verificación en dos pasos para continuar.</b> La política de seguridad de la organización la exige para tu rol; hasta activarla no podrás usar el resto del sistema.
          </span>
        </p>
      )}
      <Chequeo d={d} />
      <div className="eco-pf-dos">
        <TarjetaPassword d={d} accion={accion} />
        <TarjetaDosPasos d={d} accion={accion} recargar={recargar} />
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import type { DatosPerfil, SeguridadExtra } from '@ecovita/shared';
import { Icono } from '@/kit';
import { leerSeguridad } from '../api';
import type { useAccion } from '../useAccion';
import { Chequeo } from './Chequeo';
import { TarjetaDispositivos, TarjetaIntentos, TarjetaReglas, TarjetaSesiones } from './TarjetasAcceso';
import { TarjetaDosPasos } from './TarjetaDosPasos';
import { TarjetaPassword } from './TarjetaPassword';

/**
 * Pestaña Seguridad (tab-security), ordenada: aviso si el rol exige la verificación y falta → chequeo → contraseña y
 * verificación en dos pasos → sesiones y dispositivos de confianza → intentos fallidos y reglas de la organización.
 */
interface Props {
  d: DatosPerfil;
  accion: ReturnType<typeof useAccion>;
  recargar: () => void;
  forzar2fa: boolean;
  version: number;
}

export function Seguridad({ d, accion, recargar, forzar2fa, version }: Props) {
  const [x, setX] = useState<SeguridadExtra | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    leerSeguridad(ctrl.signal).then(setX).catch(() => undefined);
    return () => ctrl.abort();
  }, [version]);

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
      {x && (
        <>
          <div className="eco-pf-dos">
            <TarjetaSesiones x={x} accion={accion} />
            <TarjetaDispositivos x={x} dosPasos={d.seguridad.dosPasos} accion={accion} />
          </div>
          <div className="eco-pf-dos">
            <TarjetaIntentos x={x} fallos7d={d.seguridad.fallos7d} />
            <TarjetaReglas x={x} />
          </div>
        </>
      )}
    </div>
  );
}

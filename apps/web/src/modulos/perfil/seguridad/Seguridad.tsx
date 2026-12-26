import type { DatosPerfil, SeguridadExtra } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Apilado } from '@/kit';
import { DOS } from '../piezas';
import { useConsulta } from '@/lib/consulta';
import { leerSeguridad } from '../api';
import type { useAccion } from '../useAccion';
import { Chequeo } from './Chequeo';
import { TarjetaDispositivos, TarjetaIntentos, TarjetaReglas, TarjetaSesiones } from './TarjetasAcceso';
import { TarjetaDosPasos } from './TarjetaDosPasos';
import { TarjetaLlaves } from './TarjetaLlaves';
import { TarjetaPassword } from './TarjetaPassword';

/**
 * Pestaña Seguridad (tab-security), ordenada: aviso si el rol exige la verificación y falta → chequeo → contraseña y
 * verificación en dos pasos → llaves de acceso (acc-1) → sesiones y dispositivos de confianza → intentos fallidos y reglas de la organización.
 */
interface Props {
  d: DatosPerfil;
  accion: ReturnType<typeof useAccion>;
  recargar: () => void;
  forzar2fa: boolean;
}

export function Seguridad({ d, accion, recargar, forzar2fa }: Props) {
  const x = useConsulta<SeguridadExtra>('/api/perfil/seguridad', () => leerSeguridad()).datos;

  return (
    <Apilado>
      {forzar2fa && !d.seguridad.dosPasos && (
        <Aviso tono="aviso" icono="shield-alert" titulo="Configura la verificación en dos pasos para continuar.">
          La política de seguridad de la organización la exige para tu rol; hasta activarla no podrás usar el resto del sistema.
        </Aviso>
      )}
      <Chequeo d={d} />
      <div className={DOS}>
        <TarjetaPassword d={d} accion={accion} />
        <TarjetaDosPasos d={d} accion={accion} recargar={recargar} />
      </div>
      <TarjetaLlaves accion={accion} />
      {x && (
        <>
          <div className={DOS}>
            <TarjetaSesiones x={x} accion={accion} />
            <TarjetaDispositivos x={x} dosPasos={d.seguridad.dosPasos} accion={accion} />
          </div>
          <div className={DOS}>
            <TarjetaIntentos x={x} fallos7d={d.seguridad.fallos7d} />
            <TarjetaReglas x={x} />
          </div>
        </>
      )}
    </Apilado>
  );
}

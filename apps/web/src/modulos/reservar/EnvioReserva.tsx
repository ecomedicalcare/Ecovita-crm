import type { ConfigReserva } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Captcha } from '@/components/ecognia/Captcha';
import { temaAcceso } from '@/marco/hojaPublica';
import { t } from './idioma';
import type { Reserva } from './useReserva';

/**
 * res-7 (R7): el final del paso «Sus datos»: verificar que es una persona y el error del envío, si lo hay. El botón
 * «Reservar cita» es la acción principal (en «Su cita», en la hoja y en el botón fijo del celular); la revisión de lo
 * elegido ya está en «Su cita», así que no hay un paso aparte para confirmar.
 */
export function EnvioReserva({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  if (!cfg.captcha.tipo && !r.errores.envio) return null;
  return (
    <div className="grid gap-6">
      {cfg.captcha.tipo && (
        <Captcha
          ref={r.captcha}
          tipo={cfg.captcha.tipo}
          sitekey={cfg.captcha.sitekey}
          accion="reserva"
          activo
          boton={t('Reservar cita')}
          oscuro={temaAcceso() === 'dark'}
        />
      )}
      {r.errores.envio && (
        <Aviso tono="peligro" titulo={t('No se pudo reservar')}>
          <span className="whitespace-pre-line">{t(r.errores.envio)}</span>
        </Aviso>
      )}
    </div>
  );
}

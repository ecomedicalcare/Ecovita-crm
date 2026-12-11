import type { ConfigReserva } from '@ecovita/shared';
import { Aviso, Pares } from '@/components/ecognia/Bloques';
import { Captcha } from '@/components/ecognia/Captcha';
import { fechaLegible, hora12 } from '@/components/ecognia/CamposTiempo';
import { temaAcceso } from '@/marco/hojaPublica';
import type { Reserva } from './useReserva';

/** El resumen de la cita, antes de enviarla y después (pantalla final). */
export function Resumen({ r }: { r: Reserva }) {
  return (
    <Pares items={[
      { clave: 'Servicio', valor: r.servicio?.nombre ?? r.estudio, fuerte: true },
      { clave: 'Día', valor: fechaLegible(r.fecha) },
      { clave: 'Hora', valor: hora12(r.hora) },
      { clave: 'Paciente', valor: r.datos.nombre },
      { clave: 'Teléfono', valor: r.datos.telefono },
      { clave: 'Correo', valor: r.datos.email },
    ]} />
  );
}

/** Paso 4: revisar los datos (el estudio, el día y la hora están en «Tu cita»), verificar que es una persona y enviar. */
export function Confirmar({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  return (
    <div className="grid gap-4">
      <Pares items={[
        { clave: 'Paciente', valor: r.datos.nombre, fuerte: true },
        { clave: 'Teléfono', valor: r.datos.telefono },
        { clave: 'Correo', valor: r.datos.email },
      ]} />
      <p className="m-0 text-sm text-muted-foreground">La cita queda pendiente hasta que la clínica te escriba o te llame para confirmarla.</p>
      {cfg.captcha.tipo && (
        <Captcha ref={r.captcha} tipo={cfg.captcha.tipo} sitekey={cfg.captcha.sitekey} accion="reserva" activo boton="Reservar cita" oscuro={temaAcceso() === 'dark'} />
      )}
      {r.errores.envio && <Aviso tono="peligro" titulo="No se pudo reservar"><span className="whitespace-pre-line">{r.errores.envio}</span></Aviso>}
    </div>
  );
}

import type { ConfigReserva } from '@ecovita/shared';
import { Aviso, Pares } from '@/components/ecognia/Bloques';
import { Captcha } from '@/components/ecognia/Captcha';
import { temaAcceso } from '@/marco/hojaPublica';
import { paciente } from './datos';
import type { Reserva } from './useReserva';

/** Paso 4: revisar los datos (el estudio, el día y la hora están en «Tu cita»), verificar que es una persona y enviar. */
export function Confirmar({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  return (
    <div className="grid gap-6">
      <Pares
        items={[
          { clave: 'Paciente', valor: paciente(r.datos), fuerte: true },
          ...(r.datos.para === 'otro'
            ? [{ clave: 'Reserva', valor: `${r.datos.por_nombre} (${r.datos.parentesco})` }]
            : []),
          { clave: 'Documento', valor: r.datos.documento || '—' },
          { clave: 'Teléfono', valor: `${r.datos.telefono}${r.datos.whatsapp ? ' · WhatsApp' : ''}` },
          { clave: 'Correo', valor: r.datos.email || '—' },
          {
            clave: 'Seguro',
            valor: r.datos.seguro
              ? (cfg.ars.find((a) => String(a.id) === r.datos.ars_id)?.nombre ?? 'ARS')
              : 'Sin seguro',
          },
        ]}
      />
      {cfg.captcha.tipo && (
        <Captcha
          ref={r.captcha}
          tipo={cfg.captcha.tipo}
          sitekey={cfg.captcha.sitekey}
          accion="reserva"
          activo
          boton="Reservar cita"
          oscuro={temaAcceso() === 'dark'}
        />
      )}
      {r.errores.envio && (
        <Aviso tono="peligro" titulo="No se pudo reservar">
          <span className="whitespace-pre-line">{r.errores.envio}</span>
        </Aviso>
      )}
    </div>
  );
}

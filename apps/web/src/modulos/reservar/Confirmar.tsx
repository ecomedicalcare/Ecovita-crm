import type { ConfigReserva } from '@ecovita/shared';
import { Aviso, Pares } from '@/components/ecognia/Bloques';
import { Captcha } from '@/components/ecognia/Captcha';
import { temaAcceso } from '@/marco/hojaPublica';
import { paciente } from './datos';

const fechaCorta = (f: string) => (f ? f.split('-').reverse().join('/') : '—');
import type { Reserva } from './useReserva';

/** Paso 4: revisar los datos (el estudio, el día y la hora están en «Su cita»), verificar que es una persona y enviar. */
export function Confirmar({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  return (
    <div className="grid gap-6">
      <Pares
        items={[
          { clave: 'Paciente', valor: paciente(r.datos), fuerte: true },
          ...(r.datos.para === 'otro'
            ? [{ clave: 'Reserva', valor: `${r.datos.por_nombre} (${r.datos.parentesco})` }]
            : []),
          { clave: 'Nacimiento', valor: fechaCorta(r.datos.nacimiento) },
          { clave: 'Sexo', valor: r.datos.sexo === 'F' ? 'Femenino' : 'Masculino' },
          {
            clave: r.datos.documento_tipo === 'cedula' ? 'Cédula' : 'Pasaporte',
            valor: r.datos.documento || '—',
          },
          { clave: 'Teléfono', valor: `${r.datos.telefono}${r.datos.whatsapp ? ' · WhatsApp' : ''}` },
          { clave: 'Correo', valor: r.datos.email || '—' },
          {
            clave: 'Seguro',
            valor: r.datos.seguro
              ? `${cfg.ars.find((a) => String(a.id) === r.datos.ars_id)?.nombre ?? 'ARS'}${r.datos.ars_afiliado ? ` · ${r.datos.ars_afiliado}` : ''}`
              : 'Sin seguro',
          },
          ...(r.datos.mensaje.trim() ? [{ clave: 'Nota', valor: r.datos.mensaje.trim() }] : []),
          { clave: 'Recordatorios', valor: r.datos.recordatorios ? 'Por WhatsApp' : 'No' },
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

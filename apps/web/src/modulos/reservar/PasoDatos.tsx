import { t } from './idioma';
import { mascaraCedula, PARENTESCOS_RESERVA, type ConfigReserva } from '@ecovita/shared';
import { Alternar } from '@/kit';
import { Campo, Envoltura, Seleccion } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { ANTETITULO } from '@/components/ecognia/Bloques';
import { Casilla } from '@/components/ecognia/Chips';
import { DatosContacto } from './DatosContacto';
import type { Reserva } from './useReserva';

/**
 * Paso 3 (res-6, R2–R6): quién viene a la cita. Primero para quién es; si es para otra persona, quién reserva y su
 * parentesco. Luego el paciente (nombres, apellidos, nacimiento, sexo y documento) y, aparte, el contacto, el seguro y
 * el consentimiento. Cada campo se revisa al salir de él (`r.tocar`); el foco va al primero con error al seguir.
 */
export function PasoDatos({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  const { datos: d, errores: e } = r;
  const otro = d.para === 'otro';
  const cedula = d.documento_tipo === 'cedula';
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <section className="grid gap-2" aria-labelledby="res-para">
        <h3 id="res-para" className={ANTETITULO}>
          {t('¿Para quién es la cita?')}
        </h3>
        <Alternar
          className="justify-self-start"
          etiqueta={t('Para quién es la cita')}
          valor={d.para}
          onCambiar={(v) => r.cambiar('para', v as 'mi' | 'otro')}
          opciones={[
            { valor: 'mi', etiqueta: t('Para mí') },
            { valor: 'otro', etiqueta: t('Para otra persona') },
          ]}
        />
        {otro && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              etiqueta={t('Su nombre y apellido')}
              obligatorio
              autoComplete="name"
              value={d.por_nombre}
              maxLength={120}
              data-campo="por_nombre"
              onChange={(x) => r.cambiar('por_nombre', x.target.value)}
              onBlur={() => r.tocar('por_nombre')}
              error={t(e.por_nombre)}
              ayuda={t('De quien hace la reserva.')}
            />
            <div data-campo="parentesco">
              <Seleccion
                etiqueta={t('Parentesco con el paciente')}
                obligatorio
                valor={d.parentesco}
                placeholder={t('Elija el parentesco')}
                opciones={PARENTESCOS_RESERVA.map((p) => ({ valor: p, etiqueta: t(p) }))}
                error={t(e.parentesco)}
                onCambiar={(v) => r.cambiar('parentesco', v)}
              />
            </div>
          </div>
        )}
      </section>

      <section className="grid gap-2" aria-labelledby="res-paciente">
        <h3 id="res-paciente" className={ANTETITULO}>
          {t(otro ? 'Datos del paciente' : 'Sus datos')}
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            etiqueta={t('Nombres')}
            obligatorio
            autoComplete={otro ? 'off' : 'given-name'}
            value={d.nombres}
            maxLength={60}
            data-campo="nombres"
            onChange={(x) => r.cambiar('nombres', x.target.value)}
            onBlur={() => r.tocar('nombres')}
            error={t(e.nombres)}
          />
          <Campo
            etiqueta={t('Apellidos')}
            obligatorio
            autoComplete={otro ? 'off' : 'family-name'}
            value={d.apellidos}
            maxLength={60}
            data-campo="apellidos"
            onChange={(x) => r.cambiar('apellidos', x.target.value)}
            onBlur={() => r.tocar('apellidos')}
            error={t(e.apellidos)}
          />
          <div data-campo="nacimiento">
            <Fecha
              etiqueta={t('Fecha de nacimiento')}
              obligatorio
              nacimiento
              valor={d.nacimiento}
              placeholder={t('Elija la fecha')}
              onCambiar={(v) => r.cambiar('nacimiento', v)}
              error={t(e.nacimiento)}
            />
          </div>
          <div data-campo="sexo">
            <Envoltura id="res-sexo" etiqueta={t('Sexo')} obligatorio error={t(e.sexo)}>
              <div className="grid">
                <Alternar
                  className="justify-self-start"
                  etiqueta={t('Sexo')}
                  valor={d.sexo}
                  onCambiar={(v) => r.cambiar('sexo', v as 'F' | 'M')}
                  opciones={[
                    { valor: 'F', etiqueta: t('Femenino') },
                    { valor: 'M', etiqueta: t('Masculino') },
                  ]}
                />
              </div>
            </Envoltura>
          </div>
          <div className="sm:col-span-2" data-campo="documento">
            <Envoltura id="res-documento" etiqueta={t('Documento')} obligatorio={!otro}>
              <div className="grid">
                <Alternar
                  className="justify-self-start"
                  etiqueta={t('Tipo de documento')}
                  valor={d.documento_tipo}
                  onCambiar={(v) => {
                    r.cambiar('documento_tipo', v as 'cedula' | 'pasaporte');
                    r.cambiar('documento', '');
                  }}
                  opciones={[
                    { valor: 'cedula', etiqueta: t('Cédula') },
                    { valor: 'pasaporte', etiqueta: t('Pasaporte') },
                  ]}
                />
              </div>
              <Campo
                id="res-documento"
                aria-label={t(cedula ? 'Número de cédula' : 'Número de pasaporte')}
                autoComplete="off"
                value={d.documento}
                inputMode={cedula ? 'numeric' : 'text'}
                maxLength={cedula ? 13 : 20}
                placeholder={cedula ? '001-1234567-8' : 'AB1234567'}
                onChange={(x) =>
                  r.cambiar('documento', cedula ? mascaraCedula(x.target.value) : x.target.value.toUpperCase())
                }
                onBlur={() => r.tocar('documento')}
                error={t(e.documento)}
                ayuda={
                  t(otro ? 'Opcional si el paciente es menor o no lo tiene a mano.' : 'Agiliza su registro al llegar.')
                }
              />
            </Envoltura>
          </div>
        </div>
      </section>

      <DatosContacto cfg={cfg} r={r} />
      {!otro && (
        <div className="grid gap-2">
          <Casilla
            amplia
            checked={r.recordar}
            onCheckedChange={(v) => r.setRecordar(v === true)}
            etiqueta={t('Recordar mis datos en este equipo')}
            ayuda={t('La próxima vez no tendrá que escribirlos. Solo nombre, nacimiento y contacto; nunca su documento ni su seguro. No lo marque en un equipo compartido.')}
          />
          {r.recordar && (
            <button
              type="button"
              className="justify-self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground pointer-coarse:py-3"
              onClick={r.olvidar}
            >
              {t('Olvidar mis datos de este equipo')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

import { t } from './idioma';
import { formatoTelefono, type ConfigReserva } from '@ecovita/shared';
import { Alternar } from '@/kit';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { Casilla } from '@/components/ecognia/Chips';
import { ANTETITULO } from '@/components/ecognia/Bloques';
import type { Reserva } from './useReserva';

/**
 * Paso 3, segunda parte (res-6, R4–R6): contacto (teléfono con WhatsApp; correo obligatorio solo sin WhatsApp), seguro
 * opcional con la lista de ARS de la clínica, una nota corta y el consentimiento del aviso de privacidad (Ley 172-13),
 * que se guarda con su versión, la fecha, la IP y el navegador. Los recordatorios por WhatsApp se piden aparte.
 */
export function DatosContacto({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  const { datos: d, errores: e } = r;
  return (
    <>
      <section className="grid gap-2" aria-labelledby="res-contacto">
        <h3 id="res-contacto" className={ANTETITULO}>
          {t('Contacto')}
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid content-start gap-2" data-campo="telefono">
            <Campo
              etiqueta={t('Teléfono')}
              obligatorio
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={d.telefono}
              maxLength={14}
              placeholder="(809) 555-0100"
              onChange={(x) => r.cambiar('telefono', formatoTelefono(x.target.value))}
              onBlur={() => r.tocar('telefono')}
              error={t(e.telefono)}
            />
            <Casilla
              etiqueta={t('Este número tiene WhatsApp')}
              checked={d.whatsapp}
              onCheckedChange={(v) => r.cambiar('whatsapp', v === true)}
              className="pointer-coarse:min-h-12"
            />
          </div>
          <Campo
            etiqueta={t('Correo')}
            obligatorio={!d.whatsapp}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={d.email}
            maxLength={150}
            data-campo="email"
            onChange={(x) => r.cambiar('email', x.target.value)}
            onBlur={() => r.tocar('email')}
            error={t(e.email)}
            ayuda={
              t(
                d.whatsapp
                  ? 'Opcional: le enviamos aquí la confirmación.'
                  : 'Le enviamos aquí la confirmación de la cita.',
              )
            }
          />
        </div>
      </section>

      <section className="grid gap-2" aria-labelledby="res-seguro">
        <h3 id="res-seguro" className={ANTETITULO}>
          {t('Seguro médico')}
        </h3>
        <Alternar
          className="justify-self-start"
          etiqueta={t('Seguro médico')}
          valor={d.seguro ? 'si' : 'no'}
          onCambiar={(v) => {
            r.cambiar('seguro', v === 'si');
            if (v === 'no') r.cambiar('ars_id', '');
          }}
          opciones={[
            { valor: 'no', etiqueta: t('Sin seguro') },
            { valor: 'si', etiqueta: t('Con seguro (ARS)') },
          ]}
        />
        {d.seguro && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div data-campo="ars_id">
              <Seleccion
                etiqueta={t('ARS')}
                obligatorio
                valor={d.ars_id}
                placeholder={t('Elija su ARS')}
                error={t(e.ars_id)}
                opciones={cfg.ars.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))}
                onCambiar={(v) => r.cambiar('ars_id', v)}
              />
            </div>
            <Campo
              etiqueta={t('Número de afiliado')}
              autoComplete="off"
              value={d.ars_afiliado}
              maxLength={40}
              onChange={(x) => r.cambiar('ars_afiliado', x.target.value)}
              ayuda={t('Opcional: lo confirmamos al llegar.')}
            />
          </div>
        )}
      </section>

      <CampoArea
        etiqueta={t('Nota para la clínica')}
        value={d.mensaje}
        maxLength={500}
        rows={3}
        textoContador={t('{n} caracteres restantes')}
        onChange={(x) => r.cambiar('mensaje', x.target.value)}
        ayuda={t('Opcional: indicación médica o lo que debamos saber.')}
      />

      <section className="grid gap-4" aria-label={t('Consentimiento')}>
        <div data-campo="acepta_privacidad" className="grid gap-2">
          <Casilla
            checked={d.acepta_privacidad}
            onCheckedChange={(v) => r.cambiar('acepta_privacidad', v === true)}
            aria-invalid={e.acepta_privacidad ? true : undefined}
            className="pointer-coarse:min-h-12"
            etiqueta={
              <span className="block">
                {t('Acepto el')}{' '}
                <a
                  href="/privacidad"
                  target="_blank"
                  rel="noopener"
                  className="text-primary dark:text-primary-claro underline underline-offset-4"
                >
                  {t('aviso de privacidad')}
                </a>{' '}
                {t('y que la clínica use estos datos para gestionar la cita.')}
              </span>
            }
          />
          {e.acepta_privacidad && (
            <p role="alert" className="m-0 text-sm text-destructive">
              {t(e.acepta_privacidad)}
            </p>
          )}
        </div>
        <Casilla
          checked={d.recordatorios}
          onCheckedChange={(v) => r.cambiar('recordatorios', v === true)}
          etiqueta={t('Deseo recibir recordatorios de la cita por WhatsApp')}
          ayuda={t('Opcional. Puede pedir que dejemos de enviarlos cuando quiera.')}
          className="pointer-coarse:min-h-12"
        />
      </section>
    </>
  );
}

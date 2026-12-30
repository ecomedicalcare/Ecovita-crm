import { t } from './idioma';
import { useRef, useState } from 'react';
import { formatoTelefono, type ConfigReserva } from '@ecovita/shared';
import { Alternar, Boton } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Campo } from '@/components/ecognia/Campos';
import { Captcha, type CaptchaApi } from '@/components/ecognia/Captcha';
import { ErrorApi } from '@/lib/api';
import { temaAcceso } from '@/marco/hojaPublica';
import { enviarEspera } from './api';

/**
 * «¿Ningún horario le sirve?» (tanda L de la auditoría de la Agenda, 29-dic-2026): al final del paso 2, quien no encuentra
 * turno deja su nombre y teléfono y la clínica le avisa si se libera uno (cae en la Lista de espera de la Agenda).
 */
const PREF = [
  { valor: 'cualquiera', etiqueta: 'Cualquiera' },
  { valor: 'manana', etiqueta: 'Mañana' },
  { valor: 'tarde', etiqueta: 'Tarde' },
];

export function EsperaPublica({ cfg, item }: { cfg: ConfigReserva; item: number }) {
  const [abierta, setAbierta] = useState(false);
  const [d, setD] = useState({ nombre: '', telefono: '', preferencia: 'cualquiera' });
  const [estado, setEstado] = useState<{ ok?: string; error?: string; ocupado?: boolean }>({});
  const captcha = useRef<CaptchaApi>(null);
  if (estado.ok)
    return (
      <Aviso tono="ok" icono="circle-check">
        {t(estado.ok)}
      </Aviso>
    );
  if (!abierta)
    return (
      <Aviso
        tono="info"
        icono="bell"
        accion={
          <Boton variante="soft" className="pointer-coarse:h-12" onClick={() => setAbierta(true)}>
            {t('Avisarme')}
          </Boton>
        }
      >
        {t('¿Ningún horario le sirve? Le avisamos si se libera uno.')}
      </Aviso>
    );
  const enviar = async () => {
    const token = cfg.captcha.tipo ? (captcha.current?.token() ?? '') : '';
    if (cfg.captcha.tipo && !token) return;
    setEstado({ ocupado: true });
    try {
      setEstado({ ok: (await enviarEspera({ ...d, item, captcha: token })).msg });
    } catch (e) {
      setEstado({ error: e instanceof ErrorApi ? e.message : t('No se pudo enviar. Intente de nuevo.') });
      captcha.current?.reiniciar();
    }
  };
  return (
    <section aria-label={t('Avisarme si se libera un horario')} className="grid gap-4 border-t border-border pt-6">
      <h2 className="m-0 text-base font-semibold">{t('Avisarme si se libera un horario')}</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        <Campo
          etiqueta={t('Nombre')}
          autoComplete="name"
          value={d.nombre}
          maxLength={160}
          onChange={(x) => setD({ ...d, nombre: x.target.value })}
        />
        <Campo
          etiqueta={t('Teléfono')}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={d.telefono}
          onChange={(x) => setD({ ...d, telefono: formatoTelefono(x.target.value) })}
        />
      </div>
      <Alternar
        className="w-fit"
        etiqueta={t('Prefiere')}
        opciones={PREF.map((p) => ({ ...p, etiqueta: t(p.etiqueta) }))}
        valor={d.preferencia}
        onCambiar={(v) => setD({ ...d, preferencia: v })}
      />
      {cfg.captcha.tipo && (
        <Captcha
          ref={captcha}
          tipo={cfg.captcha.tipo}
          sitekey={cfg.captcha.sitekey}
          accion="reserva"
          activo
          boton={t('Avisarme')}
          oscuro={temaAcceso() === 'dark'}
        />
      )}
      {estado.error && <Aviso tono="peligro">{t(estado.error)}</Aviso>}
      <div className="flex flex-wrap gap-2">
        <Boton
          variante="primary"
          className="pointer-coarse:h-12"
          ocupado={estado.ocupado}
          onClick={() => void enviar()}
        >
          {t('Avisarme')}
        </Boton>
        <Boton variante="ghost" className="pointer-coarse:h-12" onClick={() => setAbierta(false)}>
          {t('Cancelar')}
        </Boton>
      </div>
    </section>
  );
}

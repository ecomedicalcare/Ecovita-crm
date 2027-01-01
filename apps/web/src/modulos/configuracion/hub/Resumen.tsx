import { useState } from 'react';
import { EJEMPLO_RESUMEN, RESUMEN_DEF } from '@ecovita/shared';
import { Boton, Campo, Icono, Interruptor, Rotulo } from '@/kit';
import { cn } from '@/lib/utils';
import { Fila, Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import * as api from '../api';
import { Plantilla } from './Campos';
import { AYUDA, CAMPOS, RES_MAL, RES_OK } from '../clases';
import { depende } from './clases';

/**
 * Resumen diario para el administrador = tarjeta «cfgNtResumen» del CRM: UN mensaje al día con todas las citas confirmadas
 * de hoy, por correo, WhatsApp y/o SMS, con su hora, sus plantillas (con vista previa) y «Enviar de prueba ahora».
 * Mejora: ya no hace falta un segundo job en cron-job.org: lo dispara el cron de la Agenda una vez al día, a la hora elegida.
 */
const CANAL: [string, string, string, string][] = [['admin_digest_email', 'mail', 'Por correo', 'Al «Email del administrador» de Correo SMTP'],
  ['admin_digest_whatsapp', 'message-circle', 'Por WhatsApp', 'Requiere WhatsApp Business API configurado'], ['admin_digest_sms', 'smartphone', 'Por SMS', 'Requiere Twilio configurado']];

export function Resumen({ s, telefono, admin, automaticos, ultimo }: { s: Seccion; telefono: string; admin: string; automaticos: boolean; ultimo: string }) {
  const [r, setR] = useState<{ ok: boolean; txt: string } | null>(null), [ocupado, setOcupado] = useState(false);
  const probar = async () => {
    setOcupado(true); setR(null);
    try {
      const x = await api.probarResumen();
      setR({ ok: x.ok && !x.errores.length, txt: [x.msg, x.enviados.length ? `Enviado por: ${x.enviados.join(', ')}.` : '', x.errores.join(' · ')].filter(Boolean).join(' ') });
    } catch (e) { setR({ ok: false, txt: (e as Error).message }); } finally { setOcupado(false); }
  };
  const on = s.b<boolean>('admin_digest_enabled');
  return (
    <Tarjeta id="cfgNtResumen" icono="clipboard-list" tinte="violet" titulo="Resumen diario para el administrador"
      desc="Un solo mensaje cada mañana con TODOS los pacientes confirmados de hoy: es para ti, no para el paciente">
      <Fila titulo="Activar resumen diario" desc="Ej.: «Hoy tienes 7 pacientes: 8:00 AM Juan Pérez (Sonografía), 9:00 AM María Gómez (Doppler)…»">
        <Interruptor checked={on} onChange={(e) => s.poner('admin_digest_enabled', e.target.checked)} aria-label="Activar resumen diario" /></Fila>
      {on && !automaticos && <p className={RES_MAL}><Icono n="circle-pause" /><span>No sale solo: los <b>envíos automáticos de Ecognia</b> están apagados.
        Enciéndelos en la Agenda, botón «Avisos y recordatorios» (el mismo interruptor deja salir los recordatorios a los pacientes).</span></p>}
      {on && <p className={AYUDA}><Icono n="history" /> {ultimo ? `Último envío automático: ${ultimo}` : 'Todavía no ha salido ningún resumen automático.'}</p>}
      <div className={depende(on)}>
        <div className={CAMPOS}>
          <Campo etiqueta="Hora de envío" ayuda="Sale una sola vez al día, a partir de esta hora." type="time" value={s.b<string>('admin_digest_hora') ?? '07:00'}
            onChange={(e) => s.poner('admin_digest_hora', e.target.value)} />
          <div className="flex min-w-0 flex-col gap-2"><Rotulo>Llega a</Rotulo><b className="py-2 text-sm wrap-anywhere">{admin || 'Sin correo del administrador'}</b>
            <small className={AYUDA}>WhatsApp y SMS van al de la clínica: {telefono || 'sin número (Mi empresa › Clínica)'}</small></div>
        </div>
        {CANAL.map(([k, ic, t, d]) => <Fila key={k} titulo={<><Icono n={ic} /> {t}</>} desc={d}>
          <Interruptor checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>)}
        <div className={cn(CAMPOS, 'mt-4')}>
          <Campo etiqueta="Asunto del correo" maxLength={200} value={s.b<string>('admin_digest_email_subject') ?? ''}
            placeholder={RESUMEN_DEF.admin_digest_email_subject} onChange={(e) => s.poner('admin_digest_email_subject', e.target.value)} />
          <span />
          <Plantilla s={s} k="admin_digest_email_template" l="Mensaje del correo" def={RESUMEN_DEF.admin_digest_email_template} vars={['fecha', 'cantidad', 'lista']} ej={EJEMPLO_RESUMEN} max={4000} filas={6} />
          <Plantilla s={s} k="admin_digest_texto_template" l="Texto para WhatsApp / SMS" def={RESUMEN_DEF.admin_digest_texto_template} vars={['fecha', 'cantidad', 'lista']} ej={EJEMPLO_RESUMEN} max={1000} filas={6} />
        </div>
      </div>
      <div className="mt-2 mb-4 flex flex-col items-start gap-2">
        <Boton variante="soft" icono="send" ocupado={ocupado} onClick={() => void probar()}>Enviar de prueba ahora</Boton>
        <small className={AYUDA}>Con las citas confirmadas de hoy y lo <b>guardado</b>. No cuenta como el envío del día.</small>
        {r && <p className={r.ok ? RES_OK : RES_MAL} role="status"><Icono n={r.ok ? 'circle-check' : 'circle-x'} /><span>{r.txt}</span></p>}
      </div>
    </Tarjeta>
  );
}

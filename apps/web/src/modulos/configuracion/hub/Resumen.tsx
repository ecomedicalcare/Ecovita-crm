import { useState } from 'react';
import { EJEMPLO_RESUMEN, RESUMEN_DEF } from '@ecovita/shared';
import { Boton, Icono, Interruptor } from '@/kit';
import { Fila, Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import * as api from '../api';
import { Plantilla } from './Campos';

/**
 * Resumen diario para el administrador = tarjeta «cfgNtResumen» del CRM: UN mensaje al día con todas las citas confirmadas
 * de hoy, por correo, WhatsApp y/o SMS, con su hora, sus plantillas (con vista previa) y «Enviar de prueba ahora».
 * Mejora: ya no hace falta un segundo job en cron-job.org: lo dispara el cron de la Agenda una vez al día, a la hora elegida.
 */
const CANAL: [string, string, string, string][] = [['admin_digest_email', 'mail', 'Por correo', 'Al «Email del administrador» de Correo SMTP'],
  ['admin_digest_whatsapp', 'message-circle', 'Por WhatsApp', 'Requiere WhatsApp Business API configurado'], ['admin_digest_sms', 'smartphone', 'Por SMS', 'Requiere Twilio configurado']];

export function Resumen({ s, telefono, admin }: { s: Seccion; telefono: string; admin: string }) {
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
      <div className={`cfg-hub-dep${on ? '' : ' is-off'}`}>
        <div className="cfg-hub-grid">
          <label className="ck-field"><span className="ck-lbl">Hora de envío</span><input className="ck-input" type="time" value={s.b<string>('admin_digest_hora') ?? '07:00'}
            onChange={(e) => s.poner('admin_digest_hora', e.target.value)} /><small className="cfg-hint">Sale una sola vez al día, a partir de esta hora.</small></label>
          <div className="ck-field"><span className="ck-lbl">Llega a</span><b className="cfg-hub-dato">{admin || 'Sin correo del administrador'}</b>
            <small className="cfg-hint">WhatsApp y SMS van al de la clínica: {telefono || 'sin número (Mi empresa › Clínica)'}</small></div>
        </div>
        {CANAL.map(([k, ic, t, d]) => <Fila key={k} titulo={<><Icono n={ic} /> {t}</>} desc={d}>
          <Interruptor checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>)}
        <div className="cfg-hub-sub cfg-hub-grid">
          <label className="ck-field"><span className="ck-lbl">Asunto del correo</span><input className="ck-input" maxLength={200} value={s.b<string>('admin_digest_email_subject') ?? ''}
            placeholder={RESUMEN_DEF.admin_digest_email_subject} onChange={(e) => s.poner('admin_digest_email_subject', e.target.value)} /></label>
          <span />
          <Plantilla s={s} k="admin_digest_email_template" l="Mensaje del correo" def={RESUMEN_DEF.admin_digest_email_template} vars={['fecha', 'cantidad', 'lista']} ej={EJEMPLO_RESUMEN} max={4000} filas={6} />
          <Plantilla s={s} k="admin_digest_texto_template" l="Texto para WhatsApp / SMS" def={RESUMEN_DEF.admin_digest_texto_template} vars={['fecha', 'cantidad', 'lista']} ej={EJEMPLO_RESUMEN} max={1000} filas={6} />
        </div>
      </div>
      <div className="cfg-hub-verif">
        <Boton variante="soft" icono="send" ocupado={ocupado} onClick={() => void probar()}>Enviar de prueba ahora</Boton>
        <small className="cfg-hint">Con las citas confirmadas de hoy y lo GUARDADO. No cuenta como el envío del día.</small>
        {r && <p className={`cfg-hub-res${r.ok ? ' is-ok' : ' is-mal'}`} role="status"><Icono n={r.ok ? 'circle-check' : 'circle-x'} /><span>{r.txt}</span></p>}
      </div>
    </Tarjeta>
  );
}

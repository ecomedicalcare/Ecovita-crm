import { useState } from 'react';
import { MOMENTOS } from '@ecovita/shared';
import { Icono, Interruptor, nf, Deslizable } from '@/kit';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import { Correos } from './Correos';
import { Envios } from './Envios';
import { Probar } from './Probar';
import { Recordatorios } from './Recordatorios';
import { Resumen } from './Resumen';
import { Sms } from './Sms';
import { Viaje } from './Viaje';
import { Whatsapp } from './Whatsapp';
import '../secciones/pacs.css';
import './hub.css';
import './hub2.css';
import { CELDA, VISTAZO } from '../clases';

/**
 * Communication Hub › Notificaciones = pestaña «notificaciones» del CRM (RONDA 46): pulso de canales (tocar = prender o
 * apagar), enviados este mes, viaje del paciente, canales con su prueba, avisos al administrador, esquema de recordatorios
 * el estudio de correos con la vista previa real y
 * (hub-2) SMS, WhatsApp, el resumen diario, el panel de envíos y el correo a empresas.
 */
type Info = { listo: Record<'email' | 'whatsapp' | 'sms', boolean>; mes: Record<'email' | 'whatsapp' | 'sms', { n: number; e: number }>; clinica: string; remitente: string; correo: string; telefono: string; admin: string; whatsappClinica: string };
const CANALES: ['send_patient_email' | 'send_whatsapp' | 'send_sms', 'email' | 'whatsapp' | 'sms', string, string][] = [
  ['send_patient_email', 'email', 'mail', 'Correo'], ['send_whatsapp', 'whatsapp', 'message-circle', 'WhatsApp'], ['send_sms', 'sms', 'smartphone', 'SMS']];
const ADMIN: [string, string, string][] = [['send_admin_email', 'Correo al administrador', 'Resumen diario y alertas del sistema'], ['notify_admin_new_booking_email', 'Nueva cita web → correo', 'Cuando un paciente agenda desde el sitio web'],
  ['notify_admin_new_booking_whatsapp', 'Nueva cita web → WhatsApp', 'Al WhatsApp de la clínica'], ['notify_admin_reminder_email', 'Copia de cada recordatorio', 'Al correo del administrador'],
  ['send_daily_summary_admin', 'Resumen diario', 'Las citas del día, cada mañana']];

export function Notificaciones() {
  const s = useSeccion('notificaciones'), [correo, setCorreo] = useState(MOMENTOS[0]!.k);
  const ver = (k: string) => { setCorreo(k); document.getElementById('cfgNtCorreos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  return (
    <MarcoSeccion s={s} titulo="notificaciones">{() => {
      const e = s.d!.extra as Info, tot = Object.values(e.mes).reduce((a, x) => a + x.n, 0), max = Math.max(1, ...Object.values(e.mes).map((x) => x.n));
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className="cfg-nt-canales"><small>Canales · toca para prender o apagar</small><div className="cfg-nt-canales__fila">{CANALES.map(([k, c, ic, t]) => { const on = s.b<boolean>(k); return (
            <button key={k} type="button" className={`cfg-nt-canal${on ? ' is-on' : ''}${on && !e.listo[c] ? ' is-falta' : ''}`} aria-pressed={on} onClick={() => s.poner(k, !on)}
              title={!e.listo[c] ? 'Falta configurar sus credenciales' : ''}><Icono n={ic} /><b>{t}</b><em>{!on ? 'Apagado' : e.listo[c] ? 'Listo' : 'Sin configurar'}</em></button>); })}</div></div>
          <div className={CELDA}><small>Enviados este mes</small><b>{nf(tot)}</b><div className="cfg-nt-barras">{CANALES.map(([, c, , t]) => (
            <span key={c}><i style={{ width: `${(e.mes[c].n / max) * 100}%` }} /><em>{t} · {nf(e.mes[c].n)}{e.mes[c].e ? ` · ${e.mes[c].e} con error` : ''}</em></span>))}</div></div>
          <div className={CELDA}><small>Viaje del paciente</small><b>{MOMENTOS.filter((m) => s.b<boolean>(m.k)).length} de {MOMENTOS.length}</b><span>momentos que avisan al paciente</span></div>
        </section>
        <Deslizable como="nav" className="cfg-hor-nav" aria-label="Secciones de Notificaciones">
          <a href="#cfgNtViaje"><Icono n="route" /> Viaje del paciente</a><a href="#cfgNtCanales"><Icono n="bell" /> Canales</a><a href="#cfgNtAdmin"><Icono n="user-round" /> Administrador</a>
          <a href="#cfgNtRec"><Icono n="alarm-clock" /> Recordatorios</a><a href="#cfgNtCorreos"><Icono n="mail-check" /> Estudio de correos</a>
          <a href="#cfgNtSms"><Icono n="smartphone" /> SMS</a><a href="#cfgNtWa"><Icono n="message-circle" /> WhatsApp</a><a href="#cfgNtResumen"><Icono n="clipboard-list" /> Resumen diario</a>
          <a href="#cfgNtEnvios"><Icono n="send" /> Envíos</a><a href="#cfgNtEmpresas"><Icono n="building-2" /> Empresas</a>
        </Deslizable>
        <Viaje s={s} ver={ver} />
        <Tarjeta id="cfgNtCanales" icono="bell" tinte="teal" titulo="Canales de notificación" desc="Activa cada canal y pruébalo. Configura sus credenciales antes de activarlo.">
          {CANALES.map(([k, c, ic, t]) => <Fila key={k} titulo={<><Icono n={ic} /> {t} {!e.listo[c] && <span className="ck-tag ck-tag--warn">Sin configurar</span>}</>}
            desc={c === 'email' ? 'Confirmación, recordatorios, cancelación y demás momentos' : c === 'whatsapp' ? 'Mensajes automáticos por la API de WhatsApp Business (WATI)' : 'Mensajes de texto con Twilio'}>
            <Interruptor checked={s.b<boolean>(k)} onChange={(x) => s.poner(k, x.target.checked)} aria-label={t} /></Fila>)}
          <div className="cfg-hub-pruebas"><Probar canal="email" pide="correo" /><Probar canal="whatsapp" pide="telefono" para0={e.whatsappClinica} /><Probar canal="sms" pide="telefono" /></div>
        </Tarjeta>
        <Tarjeta id="cfgNtAdmin" icono="user-round" tinte="blue" titulo="Avisos al administrador" desc={<>Van a <b>{e.admin || 'el correo del administrador (Correo SMTP)'}</b> o al WhatsApp de la clínica</>}>
          {ADMIN.map(([k, t, d]) => <Fila key={k} titulo={t} desc={d}><Interruptor checked={s.b<boolean>(k)} onChange={(x) => s.poner(k, x.target.checked)} aria-label={t} /></Fila>)}
        </Tarjeta>
        <Recordatorios s={s} />
        <Correos s={s} activo={correo} setActivo={setCorreo} info={e} />
        <Sms s={s} clinica={e.clinica} />
        <Whatsapp s={s} telefono={e.whatsappClinica} clinica={e.clinica} />
        <Resumen s={s} telefono={e.whatsappClinica} admin={e.admin} />
        <Envios />
      </>;
    }}</MarcoSeccion>
  );
}

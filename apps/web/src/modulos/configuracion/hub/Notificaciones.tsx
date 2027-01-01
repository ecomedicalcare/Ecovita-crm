import { useState } from 'react';
import { MOMENTOS } from '@ecovita/shared';
import { Deslizable, Icono, Interruptor, ListaBarras, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import { AjustesAvisos } from './AjustesAvisos';
import { AvisosEquipo } from './AvisosEquipo';
import { Correos } from './Correos';
import { Envios } from './Envios';
import { Probar } from './Probar';
import { Recordatorios } from './Recordatorios';
import { Resumen } from './Resumen';
import { Sms } from './Sms';
import { Viaje } from './Viaje';
import { Whatsapp } from './Whatsapp';
import { CELDA, NAV_SECCIONES, VISTAZO } from '../clases';

/**
 * Communication Hub › Notificaciones = pestaña «notificaciones» del CRM (RONDA 46): pulso de canales (tocar = prender o
 * apagar), enviados este mes, viaje del paciente, canales con su prueba, avisos al administrador, esquema de recordatorios
 * el estudio de correos con la vista previa real y
 * (hub-2) SMS, WhatsApp, el resumen diario, el panel de envíos y el correo a empresas.
 */
type Info = { listo: Record<'email' | 'whatsapp' | 'sms', boolean>; mes: Record<'email' | 'whatsapp' | 'sms', { n: number; e: number }>; clinica: string; remitente: string; correo: string; telefono: string; admin: string; whatsappClinica: string; automaticos: boolean; resumenUltimo: string };
const CANALES: ['send_patient_email' | 'send_whatsapp' | 'send_sms', 'email' | 'whatsapp' | 'sms', string, string][] = [
  ['send_patient_email', 'email', 'mail', 'Correo'], ['send_whatsapp', 'whatsapp', 'message-circle', 'WhatsApp'], ['send_sms', 'sms', 'smartphone', 'SMS']];
// «Resumen diario» es el mismo interruptor que el de su tarjeta (antes era otro que nada leía; 1-ene-2027). Se quitó
// «Correo al administrador» (send_admin_email): tampoco lo leía nada.
const ADMIN: [string, string, string][] = [['notify_admin_new_booking_email', 'Nueva cita web → correo', 'Cuando un paciente agenda desde el sitio web'],
  ['notify_admin_new_booking_whatsapp', 'Nueva cita web → WhatsApp', 'Al WhatsApp de la clínica'], ['notify_admin_reminder_email', 'Copia de cada recordatorio', 'Al correo del administrador'],
  ['admin_digest_enabled', 'Resumen diario', 'Las citas confirmadas del día, cada mañana (se ajusta en su tarjeta, más abajo)']];

export function Notificaciones() {
  const s = useSeccion('notificaciones'), [correo, setCorreo] = useState(MOMENTOS[0]!.k);
  const ver = (k: string) => { setCorreo(k); document.getElementById('cfgNtCorreos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  return (
    <MarcoSeccion s={s} titulo="notificaciones">{() => {
      const e = s.d!.extra as Info, tot = Object.values(e.mes).reduce((a, x) => a + x.n, 0);
      return <>
        <section className={cn(VISTAZO, 'items-start')} aria-label="De un vistazo">
          <div className={cn(CELDA, 'gap-2')}><small>Canales · toca para activar o desactivar</small><div className="flex flex-wrap gap-2">{CANALES.map(([k, c, ic, t]) => { const on = s.b<boolean>(k); return (
            <button key={k} type="button" className={cn('flex min-w-0 flex-1 basis-20 flex-col items-center gap-1 rounded-md border p-2 transition-colors [&_b]:text-xs [&_em]:text-2xs [&_em]:not-italic [&_svg]:size-4', !on ? 'border-border bg-muted/60 text-muted-foreground' : e.listo[c] ? 'border-transparent bg-primary text-primary-foreground' : 'border-aviso/50 bg-aviso/12 text-aviso-texto')} aria-pressed={on} onClick={() => s.poner(k, !on)}
              title={!e.listo[c] ? 'Falta configurar sus credenciales' : ''}><Icono n={ic} /><b>{t}</b><em>{!on ? 'Inactivo' : e.listo[c] ? 'Listo' : 'Sin configurar'}</em></button>); })}</div></div>
          <div className={CELDA}><small>Enviados este mes</small><b>{nf(tot)}</b><ListaBarras etiqueta="Enviados este mes por canal" vacio="Sin envíos este mes" filas={CANALES.map(([, c, , t]) => ({ clave: c, etiqueta: t, n: e.mes[c].n, texto: nf(e.mes[c].n),
            extra: e.mes[c].e ? <Insignia tono="peligro">{e.mes[c].e} con error</Insignia> : undefined }))} /></div>
          <div className={CELDA}><small>Viaje del paciente</small><b>{MOMENTOS.filter((m) => s.b<boolean>(m.k)).length} de {MOMENTOS.length}</b><span>momentos que avisan al paciente</span></div>
        </section>
        <Deslizable como="nav" data-sin-diferir="" className={NAV_SECCIONES} aria-label="Secciones de Notificaciones">
          <a href="#cfgNtViaje"><Icono n="route" /> Viaje del paciente</a><a href="#cfgNtCanales"><Icono n="bell" /> Canales</a><a href="#cfgNtAdmin"><Icono n="user-round" /> Administrador</a>
          <a href="#cfgNtRec"><Icono n="alarm-clock" /> Recordatorios</a><a href="#cfgNtCorreos"><Icono n="mail-check" /> Estudio de correos</a>
          <a href="#cfgNtSms"><Icono n="smartphone" /> SMS</a><a href="#cfgNtWa"><Icono n="message-circle" /> WhatsApp</a><a href="#cfgNtResumen"><Icono n="clipboard-list" /> Resumen diario</a>
          <a href="#cfgNtAvisos"><Icono n="bell-ring" /> Avisos al equipo</a><a href="#cfgNtAvisosAjustes"><Icono n="sliders-horizontal" /> Ajustes de los avisos</a><a href="#cfgNtEnvios"><Icono n="send" /> Envíos</a><a href="#cfgNtEmpresas"><Icono n="building-2" /> Empresas</a>
        </Deslizable>
        <Viaje s={s} ver={ver} />
        <Tarjeta id="cfgNtCanales" icono="bell" tinte="teal" titulo="Canales de notificación" desc="Activa cada canal y pruébalo. Configura sus credenciales antes de activarlo.">
          {CANALES.map(([k, c, ic, t]) => <Fila key={k} titulo={<><Icono n={ic} /> {t} {!e.listo[c] && <Insignia tono="aviso">Sin configurar</Insignia>}</>}
            desc={c === 'email' ? 'Confirmación, recordatorios, cancelación y demás momentos' : c === 'whatsapp' ? 'Mensajes automáticos por la API de WhatsApp Business (WATI)' : 'Mensajes de texto con Twilio'}>
            <Interruptor checked={s.b<boolean>(k)} onChange={(x) => s.poner(k, x.target.checked)} aria-label={t} /></Fila>)}
          <div className="mt-4 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3"><Probar canal="email" pide="correo" /><Probar canal="whatsapp" pide="telefono" para0={e.whatsappClinica} /><Probar canal="sms" pide="telefono" /></div>
        </Tarjeta>
        <Tarjeta id="cfgNtAdmin" icono="user-round" tinte="blue" titulo="Avisos al administrador" desc={<>Van a <b>{e.admin || 'el correo del administrador (Correo SMTP)'}</b> o al WhatsApp de la clínica</>}>
          {ADMIN.map(([k, t, d]) => <Fila key={k} titulo={t} desc={d}><Interruptor checked={s.b<boolean>(k)} onChange={(x) => s.poner(k, x.target.checked)} aria-label={t} /></Fila>)}
        </Tarjeta>
        <Recordatorios s={s} />
        <Correos s={s} activo={correo} setActivo={setCorreo} info={e} />
        <Sms s={s} clinica={e.clinica} />
        <Whatsapp s={s} telefono={e.whatsappClinica} clinica={e.clinica} />
        <Resumen s={s} telefono={e.whatsappClinica} admin={e.admin} automaticos={e.automaticos} ultimo={e.resumenUltimo} />
        <AvisosEquipo />
        <AjustesAvisos />
        <Envios />
      </>;
    }}</MarcoSeccion>
  );
}

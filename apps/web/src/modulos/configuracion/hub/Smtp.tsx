import { Alternar, Icono } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from '../secciones/useSeccion';
import { Probar } from './Probar';
import './hub.css';

/**
 * Communication Hub › Correo SMTP = pestaña «smtp» del CRM (solo superadministrador): servidor, puerto con su cifrado,
 * usuario, contraseña (nunca se muestra: vacío = se conserva), remitente y correo del administrador. «Probar el canal»
 * se conecta y envía una prueba real, y si falla dice por qué (credenciales, host o puerto, cifrado…).
 */
const PRESETS: [string, string, number, string][] = [['Brevo', 'smtp-relay.brevo.com', 587, 'tls'], ['Gmail / Workspace', 'smtp.gmail.com', 587, 'tls'],
  ['Outlook / 365', 'smtp.office365.com', 587, 'tls'], ['Zoho', 'smtp.zoho.com', 465, 'ssl']];
function Campo({ s, k, l, tipo = 'text', ph, h }: { s: Seccion; k: string; l: string; tipo?: string; ph?: string; h?: string }) {
  return <label className="ck-field"><span className="ck-lbl">{l}</span><input className="ck-input" type={tipo} value={s.b<string>(k) ?? ''} placeholder={ph} autoComplete={tipo === 'password' ? 'new-password' : 'off'} spellCheck={false}
    onChange={(e) => s.poner(k, tipo === 'number' ? Number(e.target.value) : e.target.value)} />{h && <small className="cfg-hint">{h}</small>}</label>;
}

export function Smtp() {
  const s = useSeccion('smtp');
  return (
    <MarcoSeccion s={s} titulo="configuración SMTP">{() => {
      const e = s.d!.extra as { listo: boolean; admin: string; secretos: Record<string, boolean> }, host = s.b<string>('smtp_host');
      return <>
        <section className="cfg-hero" aria-label="De un vistazo">
          <div className="cfg-hero__main"><span className="cfg-hero__logo"><Icono n="mail" /></span><div><small>Correo SMTP</small><b>{e.listo ? host : 'Sin configurar'}</b>
            <span>{e.listo ? `${s.b<number>('smtp_port')} · ${String(s.b<string>('smtp_encryption')).toUpperCase()} · ${s.b<string>('smtp_username')}` : 'Los correos a pacientes no salen hasta configurarlo'}</span></div></div>
          <div><small>Remitente</small><b>{s.b<string>('smtp_from_name') || '—'}</b><span>{s.b<string>('smtp_from_email') || 'sin correo'}</span></div>
          <div><small>Alertas y pruebas van a</small><b>{e.admin || 'Sin correo del administrador'}</b><span>Resumen diario, copias y avisos del sistema</span></div>
        </section>
        <Tarjeta id="cfgSmtpSrv" icono="mail" tinte="violet" titulo="Servidor de correo SMTP" desc="Con el que salen todos los correos del sistema">
          <span className="ck-lbl">Atajos</span>
          <div className="cfg-hub-presets">{PRESETS.map(([n, h, p, c]) => <button key={n} type="button" className={`ck-chip${host === h ? ' is-active' : ''}`} onClick={() => { s.poner('smtp_host', h); s.poner('smtp_port', p); s.poner('smtp_encryption', c); }}>{n}</button>)}</div>
          <div className="cfg-hub-grid">
            <Campo s={s} k="smtp_host" l="Host SMTP *" ph="mail.dominio.com" />
            <Campo s={s} k="smtp_port" l="Puerto" tipo="number" h="587 (TLS, recomendado) · 465 (SSL) · 25 (sin cifrado)" />
            <div className="ck-field"><span className="ck-lbl">Cifrado</span><Alternar etiqueta="Cifrado" valor={s.b<string>('smtp_encryption')} onCambiar={(v) => s.poner('smtp_encryption', v)}
              opciones={[{ valor: 'tls', etiqueta: 'TLS' }, { valor: 'ssl', etiqueta: 'SSL' }, { valor: 'none', etiqueta: 'Sin cifrado' }]} /></div>
            <Campo s={s} k="smtp_username" l="Usuario SMTP" />
            <Campo s={s} k="smtp_password" l={`Contraseña SMTP${e.secretos.smtp_password ? ' · guardada' : ''}`} tipo="password" ph={e.secretos.smtp_password ? '•••••••• (vacío = no cambiarla)' : 'Escríbela'}
              h="Por seguridad nunca se muestra; si dejas el campo vacío se conserva la actual." />
            <Campo s={s} k="smtp_from_email" l="Email remitente" tipo="email" />
            <Campo s={s} k="smtp_from_name" l="Nombre remitente" />
            <Campo s={s} k="smtp_admin_email" l="Email del administrador (alertas)" tipo="email" />
          </div>
          {(s.b<string>('smtp_encryption') === 'ssl' && s.b<number>('smtp_port') === 587) || (s.b<string>('smtp_encryption') === 'tls' && s.b<number>('smtp_port') === 465)
            ? <p className="cfg-hub-res is-mal"><Icono n="triangle-alert" /><span>El puerto {s.b<number>('smtp_port')} normalmente va con {s.b<number>('smtp_port') === 587 ? 'TLS' : 'SSL'}.</span></p> : null}
        </Tarjeta>
        <Tarjeta id="cfgSmtpPrueba" icono="flask-conical" tinte="emerald" titulo="Prueba de correo" desc="Se conecta con lo GUARDADO y envía un correo real">
          {s.cambios.length > 0 && <p className="cfg-hint"><Icono n="info" /> Guarda primero los cambios: la prueba usa la configuración guardada.</p>}
          <Probar canal="email" pide="correo" />
        </Tarjeta>
      </>;
    }}</MarcoSeccion>
  );
}

import { Alternar, Icono, Rotulo } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import { Brevo } from './Brevo';
import { Campo } from './Campos';
import { Probar } from './Probar';
import { Proveedores } from './Proveedores';
import { AYUDA, CAMPOS, CELDA, CELDA_PRINCIPAL, CHIPS, LOGO_CELDA, RES_MAL, VISTAZO } from '../clases';

/**
 * Communication Hub › Correo SMTP = pestaña «smtp» del CRM (solo superadministrador): servidor, puerto con su cifrado,
 * usuario, contraseña (nunca se muestra: vacío = se conserva), la cuota de Brevo, remitente y correo del administrador. «Probar el canal»
 * se conecta y envía una prueba real, y si falla dice por qué (credenciales, host o puerto, cifrado…).
 */
const PRESETS: [string, string, number, string][] = [['Brevo', 'smtp-relay.brevo.com', 587, 'tls'], ['Gmail / Workspace', 'smtp.gmail.com', 587, 'tls'],
  ['Outlook / 365', 'smtp.office365.com', 587, 'tls'], ['Zoho', 'smtp.zoho.com', 465, 'ssl']];

export function Smtp() {
  const s = useSeccion('smtp');
  return (
    <MarcoSeccion s={s} titulo="configuración SMTP">{() => {
      const e = s.d!.extra as { listo: boolean; admin: string }, host = s.b<string>('smtp_host');
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="mail" /></span><div><small>Correo SMTP</small><b>{e.listo ? host : 'Sin configurar'}</b>
            <span>{e.listo ? `${s.b<number>('smtp_port')} · ${String(s.b<string>('smtp_encryption')).toUpperCase()} · ${s.b<string>('smtp_username')}` : 'Los correos a pacientes no salen hasta configurarlo'}</span></div></div>
          <div className={CELDA}><small>Remitente</small><b>{s.b<string>('smtp_from_name') || '—'}</b><span>{s.b<string>('smtp_from_email') || 'sin correo'}</span></div>
          <div className={CELDA}><small>Alertas y pruebas van a</small><b>{e.admin || 'Sin correo del administrador'}</b><span>Resumen diario, copias y avisos del sistema</span></div>
        </section>
        <Tarjeta id="cfgSmtpSrv" icono="mail" tinte="violet" titulo="Servidor de correo SMTP" desc="Con el que salen todos los correos del sistema">
          <Rotulo>Atajos</Rotulo>
          <div className={cn(CHIPS, 'mb-4')}>{PRESETS.map(([n, h, p, c]) => <Chip key={n} seleccionado={host === h} onClick={() => { s.poner('smtp_host', h); s.poner('smtp_port', p); s.poner('smtp_encryption', c); }}>{n}</Chip>)}</div>
          <div className={CAMPOS}>
            <Campo s={s} k="smtp_host" l="Host SMTP *" ph="mail.dominio.com" />
            <Campo s={s} k="smtp_port" l="Puerto" tipo="number" h="587 (TLS, recomendado) · 465 (SSL) · 25 (sin cifrado)" />
            <div className="flex min-w-0 flex-col gap-2"><Rotulo>Cifrado</Rotulo><Alternar etiqueta="Cifrado" valor={s.b<string>('smtp_encryption')} onCambiar={(v) => s.poner('smtp_encryption', v)}
              opciones={[{ valor: 'tls', etiqueta: 'TLS' }, { valor: 'ssl', etiqueta: 'SSL' }, { valor: 'none', etiqueta: 'Sin cifrado' }]} /></div>
            <Campo s={s} k="smtp_username" l="Usuario SMTP" />
            <Campo s={s} k="smtp_password" l="Contraseña SMTP" ph="Escríbela" secreto />
            <Campo s={s} k="smtp_from_email" l="Email remitente" tipo="email" />
            <Campo s={s} k="smtp_from_name" l="Nombre remitente" />
            <Campo s={s} k="smtp_admin_email" l="Email del administrador (alertas)" tipo="email" />
          </div>
          {(s.b<string>('smtp_encryption') === 'ssl' && s.b<number>('smtp_port') === 587) || (s.b<string>('smtp_encryption') === 'tls' && s.b<number>('smtp_port') === 465)
            ? <p className={RES_MAL}><Icono n="triangle-alert" /><span>El puerto {s.b<number>('smtp_port')} normalmente va con {s.b<number>('smtp_port') === 587 ? 'TLS' : 'SSL'}.</span></p> : null}
          <Proveedores s={s} canal="correo" />
        </Tarjeta>
        <Brevo />
        <Tarjeta id="cfgSmtpPrueba" icono="flask-conical" tinte="emerald" titulo="Prueba de correo" desc="Se conecta con lo GUARDADO y envía un correo real">
          {s.cambios.length > 0 && <p className={AYUDA}><Icono n="info" /> Guarda primero los cambios: la prueba usa la configuración guardada.</p>}
          <Probar canal="email" pide="correo" />
        </Tarjeta>
      </>;
    }}</MarcoSeccion>
  );
}

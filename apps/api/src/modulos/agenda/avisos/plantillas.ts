import { cfgTexto } from '../../acceso/config';
import { cabeceraCorreo } from '../../marco/identidad';
import { enlaceCita } from '../web/enlace';

/**
 * Plantillas de los avisos de cita (construirPlantillaEmailCita y enviarSmsCita del CRM): el asunto y el mensaje salen de
 * Configuración › Notificaciones (claves *_email_subject / *_email_template y sms_*_template) con variables {nombre},
 * {estudio}, {fecha}, {hora}, {etiqueta}, {clinica}, {telefono}; si están vacíos, el texto de siempre. Todo se escapa.
 */
export type TipoCorreo = 'confirmacion' | 'cancelacion' | 'recordatorio' | 'agradecimiento' | 'no_show';
export type TipoSms = 'confirmada' | 'cancelada' | 'completada';
export interface CitaAviso { id: number; nombre: string; email: string | null; telefono: string | null; estudio: string; fecha: string /* 'AAAA-MM-DD HH:MM:SS' en RD */; idioma?: 'es' | 'en' }

export const BASE: Record<TipoCorreo, { icono: string; texto: string; asunto: string; cuerpo: string }> = {
  confirmacion: { icono: '✅', texto: 'Cita Confirmada', asunto: 'confirm_email_subject', cuerpo: 'confirm_email_template' },
  cancelacion: { icono: '❌', texto: 'Cita Cancelada', asunto: 'cancel_email_subject', cuerpo: 'cancel_email_template' },
  recordatorio: { icono: '⏰', texto: 'Recordatorio de Cita', asunto: 'reminder_email_subject', cuerpo: 'reminder_email_template' },
  agradecimiento: { icono: '💌', texto: '¡Gracias por su visita!', asunto: 'thank_you_email_subject', cuerpo: 'thank_you_email_template' },
  no_show: { icono: '', texto: 'Le esperamos cuando usted lo desee', asunto: 'noshow_email_subject', cuerpo: 'noshow_email_template' },
};
export const SMS: Record<TipoSms, [string, string]> = {
  confirmada: ['sms_confirm_template', 'Hola {nombre}, su cita en {clinica} para {estudio} el {fecha} a las {hora} ha sido CONFIRMADA.'],
  cancelada: ['sms_cancel_template', 'Hola {nombre}, lamentamos informarle que su cita del {fecha} fue CANCELADA. Para reagendar, contáctenos.'],
  completada: ['sms_complete_template', 'Hola {nombre}, gracias por su visita a {clinica} el {fecha}. ¡Esperamos verle pronto!'],
};
/** Nombre de la clínica (Configuración › Mi empresa); si falta, el de la plataforma. */
export const nombreClinica = async () => (await cfgTexto('clinic_name', 'Ecognia')) || 'Ecognia';
const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const poner = (t: string, v: Record<string, string>) => Object.entries(v).reduce((s, [k, x]) => s.replaceAll(k, x), t);
const d = (f: string) => new Date(`${f.slice(0, 10)}T${f.slice(11, 19) || '00:00:00'}`);

/** «lunes, 16 de noviembre de 2026» / «3:30 PM» / «16/11/2026», como el CRM. */
export const fechaLarga = (f: string) => d(f).toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const horaCorta = (f: string) => d(f).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const fechaCorta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

export async function plantillaCorreo(tipo: TipoCorreo, c: CitaAviso, etiqueta = ''): Promise<{ asunto: string; html: string; texto: string }> {
  const t = BASE[tipo];
  const clinica = await nombreClinica();
  const v: Record<string, string> = { '{nombre}': c.nombre, '{estudio}': c.estudio, '{fecha}': fechaLarga(c.fecha), '{hora}': horaCorta(c.fecha), '{etiqueta}': etiqueta, '{clinica}': clinica };
  let asunto = tipo === 'recordatorio' && etiqueta ? `⏰ ${etiqueta} — ${clinica}` : `${t.icono} ${t.texto} — ${clinica}`.trim();
  const asuntoDb = await cfgTexto(t.asunto);
  if (asuntoDb) asunto = poner(asuntoDb, v);
  let cuerpo = await cfgTexto(t.cuerpo);
  if (tipo === 'no_show') {
    const tel = await cfgTexto('clinic_phone'), web = await cfgTexto('clinic_website');
    v['{telefono}'] = tel;
    if (!asuntoDb) asunto = `Sobre su cita del ${fechaCorta(c.fecha)} — ${clinica}`;
    cuerpo ||= 'Reciba un cordial saludo.\n\nNotamos que no le fue posible asistir a su cita de {estudio}, programada para el {fecha} a las {hora}. Entendemos que pueden surgir imprevistos.\n\n'
      + `Le recordamos que puede reagendar su cita cuando usted lo desee, en el día y horario que mejor le convengan${tel ? ', comunicándose con nosotros al {telefono}' : ''}${web ? ` o a través de ${web}` : ''}. Con mucho gusto le atenderemos.\n\nQuedamos a su entera disposición.\n\nAtentamente,\n{clinica}`;
  }
  const p = (x: string) => `<p style="margin:8px 0;font-size:15px;color:#555;">${x}</p>`;
  const mensaje = cuerpo ? h(poner(cuerpo, v)).replace(/\r?\n/g, '<br>')
    : p(`📅 <strong>Fecha:</strong> ${h(v['{fecha}']!)}`) + p(`🕐 <strong>Hora:</strong> ${h(v['{hora}']!)}`) + p(`🔬 <strong>Estudio:</strong> ${h(c.estudio)}`);
  // lim-3b: en la confirmación y el recordatorio, el enlace privado para cambiar o cancelar la cita
  const enlace = c.id > 0 && (tipo === 'confirmacion' || tipo === 'recordatorio') ? enlaceCita(c.id) : '';
  // logo-3: cabecera con el ícono de la clínica (Mi empresa › Identidad en documentos › Correos a pacientes)
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">${await cabeceraCorreo(clinica)}
<div style="background:linear-gradient(135deg,#0073e6 0%,#005cc5 100%);padding:30px;text-align:center;border-radius:10px 10px 0 0;"><h1 style="color:#fff;margin:0;font-size:26px;">${h(`${t.icono} ${t.texto}`.trim())}</h1></div>
<div style="background:#f8f9fa;padding:30px;border-radius:0 0 10px 10px;"><p style="font-size:16px;color:#333;">${tipo === 'no_show' ? 'Estimado/a' : 'Hola,'} <strong>${h(c.nombre)}</strong></p>
<div style="background:#fff;padding:20px;border-radius:8px;margin:20px 0;border-left:4px solid #0073e6;">${mensaje}</div>
${enlace ? `<p style="text-align:center;margin:24px 0 8px;"><a href="${h(enlace)}" style="display:inline-block;background:#0073e6;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;">Cambiar o cancelar mi cita</a></p>
<p style="font-size:13px;color:#777;text-align:center;margin:0;">Si no puedes asistir, usa este botón para elegir otro día y hora o cancelarla.</p>` : ''}
<p style="font-size:13px;color:#999;text-align:center;margin-top:20px;">Este es un correo automático, por favor no responda.</p></div></div>`;
  const texto = cuerpo ? poner(cuerpo, v) : `Hola ${c.nombre},\n\n${t.texto}\nFecha: ${v['{fecha}']}\nHora: ${v['{hora}']}\nEstudio: ${c.estudio}\n\n${clinica}`;
  return { asunto, html, texto: enlace ? `${texto}\n\nCambiar o cancelar tu cita: ${enlace}` : texto };
}

export async function plantillaSms(tipo: TipoSms, c: CitaAviso): Promise<string> {
  const [clave, base] = SMS[tipo];
  return poner((await cfgTexto(clave)) || base, { '{nombre}': c.nombre, '{estudio}': c.estudio, '{fecha}': fechaCorta(c.fecha), '{hora}': horaCorta(c.fecha), '{clinica}': await nombreClinica() });
}

/** Variables de la plantilla de WhatsApp (enviarCitaRecordatorio): {nombre} {fecha} {hora} {medico} {estudio}. */
export const varsWhatsapp = (c: CitaAviso, medico = '') => ({ nombre: c.nombre || 'Paciente', fecha: fechaCorta(c.fecha), hora: c.fecha.slice(11, 16), medico, estudio: c.estudio || 'consulta' });

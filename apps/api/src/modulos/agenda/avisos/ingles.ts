import { filasCita, marcoCorreoCita } from './marco-correo';
import { enlaceCita } from '../web/enlace';
import { nombreClinica, type CitaAviso, type TipoCorreo, type TipoSms } from './plantillas';

/**
 * Reserva en inglés (Carlos, 30-dic-2026): quien reservó en inglés recibe la confirmación, los recordatorios y los demás
 * avisos en inglés. Las plantillas de la clínica (Notificaciones y Plantillas › Correos) están en español, así que estas
 * van con el texto fijo de aquí; el enlace de «Mi cita» abre en inglés.
 */
export const PIE_CONFIRMAR_EN = 'Reply YES to confirm your appointment or NO if you cannot come.';

const d = (f: string) => new Date(`${f.slice(0, 10)}T${f.slice(11, 19) || '00:00:00'}`);
export const fechaLargaEn = (f: string) =>
  d(f).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const horaEn = (f: string) => d(f).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const TITULO: Record<TipoCorreo, [string, string]> = {
  confirmacion: ['', 'Appointment confirmed'],
  cancelacion: ['', 'Appointment cancelled'],
  recordatorio: ['', 'Appointment reminder'],
  agradecimiento: ['', 'Thank you for your visit!'],
  no_show: ['', 'We look forward to seeing you whenever you wish'],
};
const CUERPO: Partial<Record<TipoCorreo, string>> = {
  cancelacion: 'Your appointment was cancelled. To book a new one, contact us or book online.',
  agradecimiento: 'Thank you for visiting us. We hope to see you again soon!',
  no_show:
    'We noticed you could not make it to your appointment. We understand that things come up. You can book again whenever you wish, on the day and time that suit you best.',
};

export async function correoIngles(tipo: TipoCorreo, c: CitaAviso, etiqueta = '') {
  const [, titulo] = TITULO[tipo];
  const clinica = await nombreClinica();
  const fecha = fechaLargaEn(c.fecha),
    hora = horaEn(c.fecha);
  const asunto = `${tipo === 'recordatorio' && etiqueta ? etiqueta : titulo} · ${clinica}`;
  const extra = CUERPO[tipo];
  const mensaje = (extra ? `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#334155">${h(extra)}</p>` : '')
    + filasCita([['Date', fecha], ['Time', hora], ['Study', c.estudio]]);
  const enlace = c.id > 0 && (tipo === 'confirmacion' || tipo === 'recordatorio') ? enlaceCita(c.id, 'en') : '';
  const html = await marcoCorreoCita({
    clinica, titulo, saludo: `${tipo === 'no_show' ? 'Dear' : 'Hello,'} <strong>${h(c.nombre)}</strong>`, cuerpo: mensaje, ingles: true,
    enlace: enlace ? { url: enlace, texto: 'Change or cancel my appointment', nota: 'If you cannot come, use this button to pick another day and time or cancel it.' } : undefined,
  });
  const texto = `Hello ${c.nombre},\n\n${titulo}\n${extra ? `${extra}\n` : ''}Date: ${fecha}\nTime: ${hora}\nStudy: ${c.estudio}\n\n${clinica}`;
  return { asunto, html, texto: enlace ? `${texto}\n\nChange or cancel your appointment: ${enlace}` : texto };
}

const SMS_EN: Record<TipoSms, string> = {
  confirmada: 'Hello {nombre}, your appointment at {clinica} for {estudio} on {fecha} at {hora} is CONFIRMED.',
  cancelada: 'Hello {nombre}, we are sorry to let you know that your appointment on {fecha} was CANCELLED. Contact us to book again.',
  completada: 'Hello {nombre}, thank you for visiting {clinica} on {fecha}. We hope to see you soon!',
};
export async function smsIngles(tipo: TipoSms, c: CitaAviso) {
  const v: Record<string, string> = {
    '{nombre}': c.nombre,
    '{clinica}': await nombreClinica(),
    '{estudio}': c.estudio,
    '{fecha}': d(c.fecha).toLocaleDateString('en-US'),
    '{hora}': horaEn(c.fecha),
  };
  return Object.entries(v).reduce((s, [k, x]) => s.replaceAll(k, x), SMS_EN[tipo]);
}

/** El WhatsApp de confirmación o recordatorio en inglés. */
export async function whatsappIngles(c: CitaAviso & { medico?: string }, tipo: 'confirmacion' | 'recordatorio') {
  const clinica = await nombreClinica();
  const que = tipo === 'confirmacion' ? 'your appointment is booked' : 'this is a reminder of your appointment';
  const con = c.medico ? ` with ${c.medico}` : '';
  const enlace = c.id > 0 ? enlaceCita(c.id, 'en') : '';
  return `Hello ${c.nombre || 'there'}, ${que} at ${clinica}${con}: ${c.estudio || 'consultation'}, ${fechaLargaEn(c.fecha)} at ${horaEn(c.fecha)}.${enlace ? `\nChange or cancel: ${enlace}` : ''}`;
}

import { cfgTexto } from '../../acceso/config';
import { filasCita, marcoCorreoCita } from './marco-correo';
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
  confirmacion: { icono: '', texto: 'Cita confirmada', asunto: 'confirm_email_subject', cuerpo: 'confirm_email_template' },
  cancelacion: { icono: '', texto: 'Cita cancelada', asunto: 'cancel_email_subject', cuerpo: 'cancel_email_template' },
  recordatorio: { icono: '', texto: 'Recordatorio de cita', asunto: 'reminder_email_subject', cuerpo: 'reminder_email_template' },
  agradecimiento: { icono: '', texto: '¡Gracias por su visita!', asunto: 'thank_you_email_subject', cuerpo: 'thank_you_email_template' },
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

/** «lunes, 16 de noviembre de 2026» / «3:30 p. m.» (es-DO; antes «3:30 PM») / «16/11/2026». */
export const fechaLarga = (f: string) => d(f).toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const horaCorta = (f: string) => d(f).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' });
export const fechaCorta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

export async function plantillaCorreo(tipo: TipoCorreo, c: CitaAviso, etiqueta = ''): Promise<{ asunto: string; html: string; texto: string }> {
  const t = BASE[tipo];
  const clinica = await nombreClinica();
  const v: Record<string, string> = { '{nombre}': c.nombre, '{estudio}': c.estudio, '{fecha}': fechaLarga(c.fecha), '{hora}': horaCorta(c.fecha), '{etiqueta}': etiqueta, '{clinica}': clinica };
  let asunto = tipo === 'recordatorio' && etiqueta ? `${etiqueta} · ${clinica}` : `${t.texto} · ${clinica}`;
  const asuntoDb = await cfgTexto(t.asunto);
  if (asuntoDb) asunto = poner(asuntoDb, v);
  let cuerpo = await cfgTexto(t.cuerpo);
  if (tipo === 'no_show') {
    const tel = await cfgTexto('clinic_phone'), web = await cfgTexto('clinic_website');
    v['{telefono}'] = tel;
    if (!asuntoDb) asunto = `Sobre su cita del ${fechaCorta(c.fecha)} · ${clinica}`;
    cuerpo ||= 'Reciba un cordial saludo.\n\nNotamos que no le fue posible asistir a su cita de {estudio}, programada para el {fecha} a las {hora}. Entendemos que pueden surgir imprevistos.\n\n'
      + `Le recordamos que puede reagendar su cita cuando usted lo desee, en el día y horario que mejor le convengan${tel ? ', comunicándose con nosotros al {telefono}' : ''}${web ? ` o a través de ${web}` : ''}. Con mucho gusto le atenderemos.\n\nQuedamos a su entera disposición.\n\nAtentamente,\n{clinica}`;
  }
  const mensaje = cuerpo ? `<p style="margin:0;font-size:15px;line-height:1.6;color:#334155">${h(poner(cuerpo, v)).replace(/\r?\n/g, '<br>')}</p>`
    : filasCita([['Fecha', v['{fecha}']!], ['Hora', v['{hora}']!], ['Estudio', c.estudio]]);
  // lim-3b: en la confirmación y el recordatorio, el enlace privado para cambiar o cancelar la cita
  const enlace = c.id > 0 && (tipo === 'confirmacion' || tipo === 'recordatorio') ? enlaceCita(c.id) : '';
  // Marco de la clínica con el pie «Con tecnología de Ecognia» (marco-correo.ts); de usted con el paciente
  const html = await marcoCorreoCita({
    clinica, titulo: t.texto, saludo: `Estimado(a) <strong>${h(c.nombre)}</strong>:`, cuerpo: mensaje,
    enlace: enlace ? { url: enlace, texto: 'Cambiar o cancelar mi cita', nota: 'Si no puede asistir, use este botón para elegir otro día y hora o cancelarla.' } : undefined,
  });
  const texto = cuerpo ? poner(cuerpo, v) : `Estimado(a) ${c.nombre}:\n\n${t.texto}\nFecha: ${v['{fecha}']}\nHora: ${v['{hora}']}\nEstudio: ${c.estudio}\n\n${clinica}`;
  return { asunto, html, texto: enlace ? `${texto}\n\nCambiar o cancelar su cita: ${enlace}` : texto };
}

export async function plantillaSms(tipo: TipoSms, c: CitaAviso): Promise<string> {
  const [clave, base] = SMS[tipo];
  return poner((await cfgTexto(clave)) || base, { '{nombre}': c.nombre, '{estudio}': c.estudio, '{fecha}': fechaCorta(c.fecha), '{hora}': horaCorta(c.fecha), '{clinica}': await nombreClinica() });
}

/** Variables de la plantilla de WhatsApp (enviarCitaRecordatorio): {nombre} {fecha} {hora} {medico} {estudio}. */
export const varsWhatsapp = (c: CitaAviso, medico = '') => ({ nombre: c.nombre || 'Paciente', fecha: fechaCorta(c.fecha), hora: c.fecha.slice(11, 16), medico, estudio: c.estudio || 'consulta' });

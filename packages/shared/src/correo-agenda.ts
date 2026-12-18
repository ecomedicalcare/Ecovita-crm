/**
 * doc-5b (aprobado por Carlos el 18-dic-2026): los avisos de la Agenda (con su WhatsApp y su SMS) y el correo de
 * Médico-legales como plantillas de Plantillas › Correos. Las variables ({nombre}, {fecha}…) son las de los textos de
 * hoy, así la primera versión dice lo mismo que sale ahora.
 */
import type { DefCorreo } from './correo-plantillas.js';

const CLINICA = ['clinica.nombre', 'clinica.telefono', 'clinica.direccion'];
const CITA = ['paciente.nombre', 'cita.fecha', 'cita.fecha_corta', 'cita.hora', 'cita.estudio', 'cita.medico', ...CLINICA];
/** {fecha} es la fecha larga del correo; el SMS y el WhatsApp de hoy usan la corta ({fecha_corta}). */
const VAR_CITA = { '{nombre}': 'paciente.nombre', '{estudio}': 'cita.estudio', '{fecha}': 'cita.fecha', '{fecha_corta}': 'cita.fecha_corta', '{hora}': 'cita.hora',
  '{medico}': 'cita.medico', '{etiqueta}': 'cita.etiqueta', '{clinica}': 'clinica.nombre', '{telefono}': 'clinica.telefono', '{enlace}': 'envio.enlace',
  '{fecha_anterior}': 'cita.fecha_anterior', '{hora_anterior}': 'cita.hora_anterior' };
const BOTON_CITA = { texto: 'Cambiar o cancelar mi cita', enlace: 'envio.enlace' } as const;
const agenda = (d: Pick<DefCorreo, 'clave' | 'etiqueta' | 'cuando' | 'sms' | 'whatsapp'> & { boton?: boolean; datos?: string[] }): DefCorreo => ({
  seccion: 'agenda', variables: VAR_CITA, adjunto: 'nunca', ejemplo: {}, ...d,
  boton: d.boton ? BOTON_CITA : undefined, datos: [...CITA, ...(d.datos ?? []), ...(d.boton ? ['envio.enlace'] : [])],
});

/** El WhatsApp sale solo donde sale hoy (confirmación y recordatorio) y en el cambio de cita. */
export const CORREOS_AGENDA: DefCorreo[] = [
  agenda({ clave: 'confirmacion', etiqueta: 'Confirmación', cuando: 'Al agendar la cita.', sms: true, boton: true }),
  agenda({ clave: 'recordatorio', etiqueta: 'Recordatorio', cuando: 'Antes de la cita, a mano o con los recordatorios programados.', sms: true, boton: true, datos: ['cita.etiqueta'] }),
  agenda({ clave: 'cambio_cita', etiqueta: 'Cambio de cita', cuando: 'Al mover la cita a otro día u hora (en la Agenda o desde el enlace del paciente).', sms: true, boton: true,
    datos: ['cita.fecha_anterior', 'cita.hora_anterior'] }),
  agenda({ clave: 'cancelacion', etiqueta: 'Cancelación', cuando: 'Al cancelar la cita.', sms: true, whatsapp: false }),
  agenda({ clave: 'agradecimiento', etiqueta: 'Gracias por su visita', cuando: 'Al completar la cita (si está activo en Notificaciones).', sms: true, whatsapp: false }),
  agenda({ clave: 'no_show', etiqueta: 'No asistió', cuando: 'Al marcar «No se presentó».', sms: false, whatsapp: false }),
  { clave: 'medicolegal', seccion: 'legales', etiqueta: 'Documento médico-legal', cuando: 'Al enviar por correo un consentimiento u otro documento firmado.',
    datos: ['paciente.nombre', 'documento.tipo', 'documento.numero', ...CLINICA], adjunto: 'siempre', whatsapp: false, sms: false,
    variables: { '{documento}': 'documento.tipo', '{paciente}': 'paciente.nombre', '{codigo}': 'documento.numero', '{clinica}': 'clinica.nombre' },
    ejemplo: { 'documento.tipo': 'Consentimiento informado', 'documento.numero': 'DL-000045' } },
];

/** Textos de siempre de la Agenda (los que salen cuando Notificaciones está vacío), con las variables de hoy. */
export const TEXTO_CITA: Record<string, { asunto: string; cuerpo: string; sms?: string }> = {
  confirmacion: { asunto: '✅ Cita Confirmada — {clinica}', cuerpo: '', sms: 'Hola {nombre}, su cita en {clinica} para {estudio} el {fecha_corta} a las {hora} ha sido CONFIRMADA.' },
  recordatorio: { asunto: '⏰ Recordatorio de Cita — {clinica}', cuerpo: '', sms: 'Recordatorio: cita para {estudio} el {fecha_corta} {hora}. — {clinica}' },
  cambio_cita: { asunto: '🔁 Su cita cambió de día — {clinica}',
    cuerpo: 'Su cita de {estudio} cambió de día u hora.\n\nAntes: {fecha_anterior} a las {hora_anterior}\nAhora: {fecha} a las {hora}\n\nSi el nuevo horario no le conviene, puede cambiarlo o cancelar la cita con el botón de abajo.',
    sms: 'Hola {nombre}, su cita en {clinica} para {estudio} cambió al {fecha_corta} a las {hora}.' },
  cancelacion: { asunto: '❌ Cita Cancelada — {clinica}', cuerpo: '', sms: 'Hola {nombre}, lamentamos informarle que su cita del {fecha_corta} fue CANCELADA. Para reagendar, contáctenos.' },
  agradecimiento: { asunto: '💌 ¡Gracias por su visita! — {clinica}', cuerpo: '', sms: 'Hola {nombre}, gracias por su visita a {clinica} el {fecha_corta}. ¡Esperamos verle pronto!' },
  no_show: { asunto: 'Sobre su cita del {fecha_corta} — {clinica}',
    cuerpo: 'Reciba un cordial saludo.\n\nNotamos que no le fue posible asistir a su cita de {estudio}, programada para el {fecha} a las {hora}. Entendemos que pueden surgir imprevistos.\n\nLe recordamos que puede reagendar su cita cuando usted lo desee, en el día y horario que mejor le convengan, comunicándose con nosotros al {telefono}. Con mucho gusto le atenderemos.\n\nQuedamos a su entera disposición.\n\nAtentamente,\n{clinica}' },
};
/** Cuerpo de siempre cuando Notificaciones no tiene texto: fecha, hora y estudio. */
export const CUERPO_CITA_BASE = '📅 Fecha: {fecha}\n🕐 Hora: {hora}\n🔬 Estudio: {estudio}';

import { CUERPO_CITA_BASE, TEXTO_CITA, WA_DEF, correoDeHoy, defCorreo, type ClaveCorreo, type CorreoPlantilla } from '@ecovita/shared';
import { cfgTexto } from '../acceso/config';
import { BASE, SMS, type TipoCorreo, type TipoSms } from '../agenda/avisos/plantillas';
import { opcionesDl } from '../medicolegal/opciones';

/**
 * doc-5b (G2): el texto que sale hoy de cada aviso de la Agenda (Configuraciones › Notificaciones o el de siempre) y del
 * correo de Médico-legales (Configuraciones › Legales), convertido a plantilla: la primera versión y «Restaurar».
 */
const SMS_DE: Partial<Record<ClaveCorreo, TipoSms>> = { confirmacion: 'confirmada', cancelacion: 'cancelada', agradecimiento: 'completada' };
/** En el SMS y el WhatsApp de hoy {fecha} es la fecha corta. */
const corta = (t: string) => t.replaceAll('{fecha}', '{fecha_corta}');

export async function correoHoyAgenda(clave: ClaveCorreo): Promise<CorreoPlantilla> {
  const def = defCorreo(clave)!;
  if (clave === 'medicolegal') {
    const o = await opcionesDl();
    const parr = o.dl_correo_mensaje.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    return correoDeHoy(def, { asunto: o.dl_correo_asunto, cuerpo: ['Estimado(a) {paciente}:', ...parr].join('\n\n'), whatsapp: '', adjunto: true });
  }
  const base = TEXTO_CITA[clave]!, cfg = clave in BASE ? BASE[clave as TipoCorreo] : null;
  const asunto = (cfg && (await cfgTexto(cfg.asunto))) || base.asunto;
  const cuerpo = (cfg && (await cfgTexto(cfg.cuerpo))) || base.cuerpo || CUERPO_CITA_BASE;
  const saludo = 'Estimado(a) {nombre}:'; // de usted con el paciente (docs/marca-ecognia.md §8)
  const tipoSms = SMS_DE[clave];
  const sms = tipoSms ? corta((await cfgTexto(SMS[tipoSms][0])) || SMS[tipoSms][1]) : (base.sms ?? '');
  // El WhatsApp de hoy es uno solo para la confirmación y el recordatorio; el cambio de cita es nuevo y lleva el suyo
  const wa = def.whatsapp === false ? '' : clave === 'cambio_cita' ? sms : corta((await cfgTexto('whatsapp_template_message')) || WA_DEF);
  return correoDeHoy(def, { asunto, cuerpo: `${saludo}\n\n${cuerpo}`, whatsapp: wa, sms, adjunto: false });
}

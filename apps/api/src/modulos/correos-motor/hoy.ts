import { correoDeHoy, defCorreo, type ClaveCorreo, type CorreoPlantilla } from '@ecovita/shared';
import { cfgTexto } from '../acceso/config';
import { plantillaCorreo } from '../certificados/apostilla';
import { imCfg } from '../docmed/envio';
import { VT_DEF } from '../ventas/envio';
import { correoHoyAgenda } from './hoy-agenda';

/**
 * doc-5 (G2): el texto que sale HOY de cada correo, convertido a plantilla. Es la primera versión de la ficha y lo que
 * trae «Restaurar». Lee lo que la clínica guardó en cada pantalla (Certificados, Enviar al paciente, Facturación).
 */
const WA_CERT = 'Hola {nombre}, su certificado médico {numero} ya está disponible. Puede verlo y descargarlo aquí: {enlace}';
const venta = async (k: string) => (await cfgTexto(k, VT_DEF[k]!)) || VT_DEF[k]!;

export async function correoHoy(clave: ClaveCorreo): Promise<CorreoPlantilla> {
  const def = defCorreo(clave)!;
  if (def.seccion === 'agenda' || def.seccion === 'legales') return correoHoyAgenda(clave);
  if (clave === 'certificado' || clave === 'apostilla') {
    const pl = await plantillaCorreo(), ap = clave === 'apostilla';
    return correoDeHoy(def, { asunto: ap ? pl.ap_asunto : pl.asunto, cuerpo: ap ? pl.ap_cuerpo : pl.cuerpo, whatsapp: ap ? '' : WA_CERT, adjunto: true });
  }
  if (clave === 'indicacion') {
    return correoDeHoy(def, { asunto: await imCfg('im_envio_email_asunto'), cuerpo: await imCfg('im_envio_email_cuerpo'), whatsapp: await imCfg('im_envio_wa_texto'),
      sms: await imCfg('im_envio_sms_texto'), adjunto: (await imCfg('im_envio_email_pdf')) === '1' });
  }
  return correoDeHoy(def, { asunto: await venta('fact_envio_asunto'), cuerpo: await venta('fact_envio_cuerpo'), whatsapp: await venta('fact_envio_wa'), adjunto: true });
}

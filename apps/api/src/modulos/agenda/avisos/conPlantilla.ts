import type { ClaveCorreo } from '@ecovita/shared';
import { cfgTexto } from '../../acceso/config';
import { enOrden } from '../../comunicacion/proveedores';
import { correoPublicado, type CorreoListo } from '../../correos-motor/enviar';
import { enlaceCita } from '../web/enlace';
import { fechaCorta, fechaLarga, horaCorta, nombreClinica, type CitaAviso, type TipoSms } from './plantillas';

/**
 * doc-5b: los avisos de la cita con la plantilla publicada en Plantillas › Correos › Agenda. Sin publicada, cada envío
 * sigue con el texto de hoy (Notificaciones), así nada cambia hasta que la clínica publique.
 */
export const CLAVE_SMS: Record<TipoSms, ClaveCorreo> = { confirmada: 'confirmacion', cancelada: 'cancelacion', completada: 'agradecimiento' };
const CON_BOTON = new Set<ClaveCorreo>(['confirmacion', 'recordatorio', 'cambio_cita']);

/** Las variables de la cita ({nombre}, {fecha}…) para la plantilla. `antes`: la fecha vieja, en el cambio de cita. */
export async function varsCita(c: CitaAviso & { medico?: string }, clave: ClaveCorreo, o: { etiqueta?: string; antes?: string } = {}): Promise<Record<string, string>> {
  const v: Record<string, string> = {
    '{nombre}': c.nombre || 'Paciente', '{estudio}': c.estudio || 'consulta', '{fecha}': fechaLarga(c.fecha), '{fecha_corta}': fechaCorta(c.fecha), '{hora}': horaCorta(c.fecha),
    '{medico}': c.medico ?? '', '{etiqueta}': o.etiqueta ?? '', '{clinica}': await nombreClinica(), '{telefono}': await cfgTexto('clinic_phone'),
  };
  if (c.id > 0 && CON_BOTON.has(clave)) v['{enlace}'] = enlaceCita(c.id);
  if (o.antes) Object.assign(v, { '{fecha_anterior}': fechaLarga(o.antes), '{hora_anterior}': horaCorta(o.antes) });
  return v;
}

/** La plantilla publicada de este aviso, ya con los datos de la cita (o null: se usa el texto de hoy). */
export const publicadoCita = async (clave: ClaveCorreo, c: CitaAviso & { medico?: string }, o: { etiqueta?: string; antes?: string } = {}): Promise<CorreoListo | null> =>
  correoPublicado(clave, await varsCita(c, clave, o));

/** ¿Hay algún proveedor de WhatsApp configurado? (para no registrar un fallo en cada cambio de cita sin WhatsApp). */
export const hayWhatsapp = async () => (await enOrden('whatsapp')).lista.length > 0;

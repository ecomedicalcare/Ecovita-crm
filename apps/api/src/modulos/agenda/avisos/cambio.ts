import { cfgBool } from '../../acceso/config';
import { correoListo } from '../../correos-motor/enviar';
import { correo, registrar, sms, whatsapp, type Resultado } from './canales';
import { hayWhatsapp, varsCita } from './conPlantilla';
import { datosCita } from './disparos';
import { varsWhatsapp } from './plantillas';

/**
 * doc-5b: «Cambio de cita». Cuando la cita pasa a otro día u hora (la recepción en la Agenda, con «Avisar al paciente»,
 * o el paciente desde su enlace) se le avisa con la plantilla Cambio de cita: correo, SMS si están activos y WhatsApp si
 * hay proveedor. Es un aviso nuevo: sin publicar sale con el texto de siempre. Nunca lanza.
 */
export async function avisarCambio(id: number, antes: string): Promise<{ hechos: string[]; fallos: string[] }> {
  const hechos: string[] = [], fallos: string[] = [];
  try {
    const c = await datosCita(id);
    if (!c || c.fecha.slice(0, 16) === antes.slice(0, 16)) return { hechos, fallos };
    const t = await correoListo('cambio_cita', await varsCita(c, 'cambio_cita', { antes }));
    const anotar = (r: Resultado, que: string) => (r.ok ? hechos.push(que) : fallos.push(`${que.split(' ')[0]} (${r.error ?? 'error'})`));
    if (c.email) {
      const r = await correo(c.email, c.nombre, t.asunto, t.html, t.texto);
      await registrar(c.id, 'cambio_cita', 'email', { mensaje: t.asunto, ok: r.ok, error: r.error });
      anotar(r, `correo a ${c.email}`);
    }
    if (c.telefono && t.sms && (await cfgBool('send_sms', false))) {
      const r = await sms(c.telefono, t.sms);
      await registrar(c.id, 'cambio_cita', 'sms', { telefono: c.telefono, mensaje: t.sms, ok: r.ok, error: r.error, proveedor: r.proveedor });
      anotar(r, 'SMS');
    }
    if (c.telefono && t.whatsapp && (await hayWhatsapp())) anotar(await whatsapp(c.id, c.telefono, varsWhatsapp(c, c.medico), 'cambio_cita', undefined, t.whatsapp), 'WhatsApp');
  } catch (e) { console.error('[avisos] cambio de cita', (e as Error).message); }
  return { hechos, fallos };
}

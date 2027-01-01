import { fechaLargaEn } from '../agenda/avisos/ingles';
import { ej, uno } from '@/lib/pg';
import { decirDia, decirHora } from '../recepcion/frases';
import { registrarLog } from '../perfil/registro';
import type { Conversacion } from './datos';
import { respuestaSiNo } from './siNo';

/**
 * Confirmar la cita respondiendo al recordatorio de WhatsApp (tanda L de la auditoría de la Agenda, 29-dic-2026). El
 * recordatorio de una cita pendiente termina con PIE_CONFIRMAR. Si en los 3 días siguientes el paciente contesta «SÍ» desde
 * ese mismo número, la cita queda confirmada; si contesta «NO», la conversación pasa a la clínica para cambiarla o
 * cancelarla (nada se cancela solo). Todo queda en el historial de la cita y en la bitácora.
 */
interface Cita { id: number; fecha: string; hora: string; idioma: string; ts: string }

/** La cita pendiente más próxima de ese número con un recordatorio por WhatsApp de los últimos 3 días. */
async function citaDe(contacto: string, desde: number): Promise<Cita | undefined> {
  const d = contacto.replace(/\D/g, '').slice(-10);
  if (d.length < 10) return undefined;
  return uno<Cita>(`SELECT c.id::int AS id, to_char(c.fecha, 'YYYY-MM-DD') AS fecha, to_char(c.fecha, 'HH24:MI') AS hora, c.idioma, to_char(c.fecha, 'YYYY-MM-DD HH24:MI:SS') AS ts FROM agenda.citas c
     WHERE c.deleted_at IS NULL AND c.estado = 'pendiente' AND c.fecha > now() AND c.fecha < now() + interval '4 days'
       AND right(regexp_replace(coalesce(c.telefono, ''), '\\D', '', 'g'), 10) = :d
       AND EXISTS (SELECT 1 FROM sistema.notificaciones_log n WHERE n.cita_id = c.id AND n.canal = 'whatsapp' AND n.tipo = 'recordatorio'
         AND n.estado <> 'fallido' AND n.fecha_envio > greatest(now() - interval '3 days', to_timestamp(:desde)))
     ORDER BY c.fecha LIMIT 1`, { d, desde: desde / 1000 });
}

/** `desde` (ms): solo un recordatorio posterior; antes de eso, el «sí» o el «no» contesta a lo último que preguntó el chat. */
/** Si el mensaje es la respuesta al recordatorio, la atiende y devuelve lo que se le contesta; si no, null. */
const fechaHoraEn = (ts: string) =>
  `${fechaLargaEn(ts)} at ${new Date(ts.replace(' ', 'T')).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;

export async function atenderSiNo(c: Pick<Conversacion, 'id' | 'canal' | 'contacto'>, texto: string, desde = 0): Promise<{ texto: string; clinica: boolean } | null> {
  if (c.canal !== 'whatsapp') return null;
  const r = respuestaSiNo(texto);
  if (!r) return null;
  const cita = await citaDe(c.contacto, desde);
  if (!cita) return null;
  const en = cita.idioma === 'en';
  const cuando = en ? fechaHoraEn(cita.ts) : `${decirDia(cita.fecha)} a las ${decirHora(cita.hora)}`;
  if (r === 'si') {
    if (!(await ej(`UPDATE agenda.citas SET estado = 'confirmada', fecha_actualizacion = now() WHERE id = :id AND estado = 'pendiente'`, { id: cita.id }))) return null;
    await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_anterior, estado_nuevo, comentario, fecha_cambio)
        VALUES (:c, NULL, 'cambiar_estado', 'pendiente', 'confirmada', 'El paciente confirmó respondiendo SÍ al recordatorio por WhatsApp', now())`, { c: cita.id });
    await registrarLog(0, 'cita_confirmada_whatsapp', 'agenda', `Cita #${cita.id} confirmada por el paciente desde WhatsApp`, { ip: '', ua: 'whatsapp' }, { referencia: cita.id });
    return { texto: en ? `Thank you. Your appointment on ${cuando} is confirmed. We look forward to seeing you.` : `Gracias. Su cita del ${cuando} quedó confirmada. Le esperamos.`, clinica: false };
  }
  await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, comentario, fecha_cambio)
      VALUES (:c, NULL, 'comentario', 'El paciente respondió NO al recordatorio por WhatsApp: no puede venir', now())`, { c: cita.id });
  await registrarLog(0, 'cita_no_puede_whatsapp', 'agenda', `Cita #${cita.id}: el paciente dijo que no puede venir (WhatsApp)`, { ip: '', ua: 'whatsapp' }, { referencia: cita.id });
  return {
    texto: en
      ? `Understood, you cannot come on ${cuando}. Someone from the clinic will write to you here to change or cancel it.`
      : `Entendido, no puede venir el ${cuando}. Alguien de la clínica le escribe por aquí para cambiarla o cancelarla.`,
    clinica: true,
  };
}

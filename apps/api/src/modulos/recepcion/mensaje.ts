import { LEGAL_VERSION, formatoTelefono, mensajeRecepcionSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { uno } from '@/lib/pg';
import { registrarLog } from '../perfil/registro';
import { ahoraRd, hoyRd } from '../agenda/comun';
import { TEXTO_CRISIS, TEXTO_CRISIS_EN, TEXTO_EMERGENCIA, TEXTO_EMERGENCIA_EN, alarma } from './alarmas';
import { quienRecibe } from './ajustes';
import { anotarUso } from './uso';

/** Tarea de hoy para quien atiende a los pacientes. */
export const tareaRecepcion = async (uid: number, titulo: string, detalle: string, urgente: boolean) =>
  Number((await uno<{ id: number }>(`INSERT INTO agenda.tareas (titulo, descripcion, fecha, duracion, prioridad, categoria, repetir, compartida, completada, asignado_a, creado_por, creado_en)
    VALUES (:t, :d, :f, 30, :pri, 'general', 'no', false, false, :u, :u, now()) RETURNING id`, { t: titulo.slice(0, 200), d: detalle, f: hoyRd(), pri: urgente ? 'alta' : 'normal', u: uid }))!.id);

/** eco-8 · «Que me llamen»: le llega como tarea de hoy a la persona elegida en Configuraciones (Tareas y su campana avisan). */
export async function dejarMensaje(cuerpo: Record<string, unknown>, p: { ip: string; ua: string }) {
  const r = mensajeRecepcionSchema.safeParse(cuerpo);
  if (!r.success) throw new HttpError(422, r.error.issues[0]?.message ?? 'Revise los datos.', String(r.error.issues[0]?.path[0] ?? 'datos'));
  const uid = await quienRecibe();
  if (!uid) throw new HttpError(409, 'Por ahora no recibimos mensajes por aquí. Llame a la clínica.', 'apagada');
  const { nombre, telefono, mensaje } = r.data, a = alarma(mensaje), tel = formatoTelefono(telefono);
  const id = await tareaRecepcion(uid, `${a ? 'URGENTE: llamar' : 'Llamar'} a ${nombre}`,
    `Teléfono: ${tel}\n\n${mensaje}\n\nLo dejó en la recepcionista en línea el ${ahoraRd().slice(0, 16)}. Aceptó el aviso de privacidad (versión ${LEGAL_VERSION}).`, !!a);
  await registrarLog(0, 'crear_tarea', 'agenda', `Tarea #${id}: mensaje de la recepcionista en línea`, p, { referencia: id });
  await anotarUso('mensaje', a);
  if (r.data.idioma === 'en')
    return { ok: true as const, urgente: !!a, texto: a ? `We received your message, but do not wait for the call. ${a === 'crisis' ? TEXTO_CRISIS_EN : TEXTO_EMERGENCIA_EN}` : `Thank you, ${nombre.split(' ')[0]}. The clinic will call you at ${tel}.` };
  return { ok: true as const, urgente: !!a, texto: a ? `Recibimos su mensaje, pero no espere la llamada. ${a === 'crisis' ? TEXTO_CRISIS : TEXTO_EMERGENCIA}` : `Gracias, ${nombre.split(' ')[0]}. La clínica le llamará al ${tel}.` };
}

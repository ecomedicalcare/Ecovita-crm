import { citaPorChatSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { configReserva } from '../agenda/web/publico';
import { reservar } from '../agenda/web/reserva';
import { guardarChat } from '../agenda/web/reservaV2';

/** Ronda 5 · La cita del formulario corto del chat de /reservar: las mismas revisiones que la página (`reservar`). */
export async function reservarEnChat(cuerpo: unknown, ip: string, ua: string) {
  const p = citaPorChatSchema.safeParse(cuerpo);
  if (!p.success) throw new HttpError(422, p.error.issues[0]?.message ?? 'Revise los datos.', 'validacion');
  const cfg = await configReserva(), d = p.data, s = cfg.servicios.find((x) => x.id === d.item);
  if (!cfg.disponible || !cfg.recepcion?.citas) throw new HttpError(409, 'Por ahora no se reserva desde el chat. Use la página de reservas.', 'apagada');
  if (!s) throw new HttpError(422, 'El servicio elegido ya no está disponible. Elija otro.', 'validacion');
  const r = await reservar({ nombre: d.nombre, documento: '', email: d.email, telefono: d.telefono, fecha: d.fecha, hora: d.hora, item_id: d.item, estudio: s.nombre, mensaje: '' },
    { estado: 'confirmada', canal: 'recepcionista', nota: 'Reserva en línea en el chat de la recepcionista', desde: 'web',
      guardar: (c, id) => guardarChat(c, id, { ars: d.ars_id, whatsapp: false, idioma: d.idioma, recordatorios: false }, ip, ua) }, ip, ua);
  return { ok: true as const, codigo: r.codigo, estado: r.estado };
}

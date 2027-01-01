import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { sel } from '@/lib/pg';
import { ahoraRd, hoyRd, sumarDias } from '../agenda/comun';
import { tokenCita } from '../agenda/web/enlace';
import { filaCita, horasMiCita, leerMiCita, motivoBloqueo } from '../agenda/web/miCita';
import { accionMiCita } from '../agenda/web/miCitaAcciones';
import { semanaReserva } from '../agenda/web/publico';
import { decirDia, decirHora } from '../recepcion/frases';
import { ES_SU_TELEFONO } from './bandeja';
import { botonMia, nombreCanal, telefonoPropio, type Respuesta } from './citas';
import type { Conversacion } from './datos';
import { PERSONA, recortar } from './formato';
import { cuando, mismoNombre, nombreDe, type EstadoCita } from './pasos';

/**
 * Ronda 5 · Cambiar o cancelar por WhatsApp. Solo las citas del teléfono que verifica Meta y cuyo paciente se llama como escribió;
 * si no hay, no se dice si el teléfono o el nombre fallaron. Las mismas reglas y avisos que el enlace «Mi cita» del correo.
 */
const MAX_DIAS = 3, MAX_HORAS = 8;
const conPersona = (texto: string): Respuesta => ({ m: { texto, opciones: [] }, cita: null, persona: true });
const PASO_CLINICA = 'Le paso con alguien de la clínica, que le ayuda por aquí.';

export async function buscarMias(c: Conversacion, est: EstadoCita, escrito: string): Promise<Respuesta> {
  const nombre = nombreDe(escrito) ?? escrito;
  const tel = telefonoPropio(c);
  if (!tel || !(await permitir(`chat-micita:${c.id}`, 4, 3600))) return conPersona(`No pude encontrar su cita. ${PASO_CLINICA}`);
  // Un número de otro país se compara completo: sus últimos 10 dígitos pueden ser los de otra persona de aquí
  const local = /^1\d{10}$/.test(c.contacto);
  const filas = nombre.split(/\s+/).length > 7 ? [] : await sel<{ id: number; nombre: string; completo: string; fecha: string; hora: string; servicio: string }>(`SELECT c.id::int, coalesce(c.nombre, '') AS nombre, trim(coalesce(c.paciente_nombre, '') || ' ' || coalesce(c.paciente_apellido, '')) AS completo,
      to_char(c.fecha, 'YYYY-MM-DD') AS fecha, to_char(c.fecha, 'HH24:MI') AS hora, coalesce(c.estudio, '') AS servicio
    FROM agenda.citas c WHERE c.deleted_at IS NULL AND c.estado IN ('pendiente', 'confirmada') AND c.fecha > :ahora::timestamp AND ${local ? ES_SU_TELEFONO('c', ['telefono']) : `regexp_replace(coalesce(c.telefono, ''), '\\D', '', 'g') = :d`} ORDER BY c.fecha LIMIT 20`, { ahora: ahoraRd(), d: tel });
  const mias = filas.filter((f) => mismoNombre(nombre, f.nombre) || mismoNombre(nombre, f.completo)).slice(0, 9);
  if (!mias.length) return { m: { texto: 'No encontré una cita próxima con esos datos. Escriba nombre y apellido como los dio al reservar o hable con la clínica.', opciones: [PERSONA] }, cita: { ...est, paso: 'dato', en: Date.now() } };
  const e: EstadoCita = { ...est, paso: 'cual', en: Date.now(), ids: mias.map((x) => x.id) };
  if (mias.length === 1) return verMia(e, mias[0]!.id);
  return { m: { texto: 'Encontré estas citas. ¿Cuál es?', opciones: mias.map((x) => ({ ...botonMia('ver', x.id, recortar(`${x.fecha.slice(8)}/${x.fecha.slice(5, 7)}, ${decirHora(x.hora)}`, 24)), detalle: x.servicio })) }, cita: e };
}

/** La cita, sus botones o por qué no se puede tocar. Se lee de nuevo cada vez: la clínica pudo cambiarla. */
export async function verMia(est: EstadoCita, id: number, aviso = ''): Promise<Respuesta> {
  const f = await filaCita(id);
  if (!f) return conPersona(`Esa cita ya no está. ${PASO_CLINICA}`);
  const es = `${f.servicio}, ${cuando(f.inicio.slice(0, 10), f.inicio.slice(11, 16))}`;
  if (await motivoBloqueo(f)) return conPersona(`Su cita: ${es}\n\nEsta cita no la puedo cambiar ni cancelar por aquí. ${PASO_CLINICA}`);
  return { m: { texto: `${aviso ? `${aviso}\n\n` : ''}Su cita: ${es}\n\n¿Qué quiere hacer?`, opciones: [botonMia('cambiar', id, 'Cambiar la hora'), botonMia('cancelar', id, 'Cancelarla'), botonMia('igual', id, 'Dejarla así')] }, cita: { ...est, paso: 'mia', id } };
}

/** «¿Seguro?» antes de cancelar. */
export async function cualMia(est: EstadoCita): Promise<Respuesta> {
  const v = await verMia(est, est.id!);
  if (v.persona) return v;
  return { m: { texto: `${v.m.texto.split('\n\n')[0]}\n\n¿Seguro que quiere cancelarla? La hora queda libre para otra persona.`, opciones: [botonMia('si', `${est.id}:x`, 'Sí, cancelarla'), botonMia('igual', est.id!, 'No, dejarla')] }, cita: { ...est, paso: 'cancelar' } };
}

/** Horas libres para moverla: las del día que pidió o las de los próximos días. */
export async function horasDeMia(est: EstadoCita, pedida = '', turno = '', aviso = ''): Promise<Respuesta> {
  const token = tokenCita(est.id!), v = await verMia(est, est.id!);
  if (v.persona) return v;
  const mia = await leerMiCita(token), hoy = hoyRd(), limite = sumarDias(hoy, mia.dias.max), primero = sumarDias(hoy, mia.dias.min);
  const libres = async (f: string) => (await horasMiCita(token, f)).horas.filter((h) => h.libre && (!turno || (turno === 'manana') === h.hora < '12:00')).map((h) => h.hora);
  const dias: { fecha: string; horas: string[] }[] = [];
  if (pedida >= primero && pedida <= limite) { const horas = await libres(pedida); if (horas.length) dias.push({ fecha: pedida, horas: horas.slice(0, MAX_HORAS) }); }
  const delDia = dias.length > 0;
  for (let s = 0, desde = pedida > primero && pedida <= limite ? pedida : primero; !delDia && s < 3 && dias.length < MAX_DIAS && desde <= limite; s++, desde = sumarDias(desde, 7)) {
    for (const d of (await semanaReserva(desde, mia.item)).dias) {
      if (!d.libres || dias.length >= MAX_DIAS) continue;
      const horas = await libres(d.fecha);
      if (horas.length) dias.push({ fecha: d.fecha, horas: horas.slice(0, 3) });
    }
  }
  if (!dias.length) return conPersona(`No encontré otra hora libre en los próximos días. ${PASO_CLINICA}`);
  const texto = delDia ? `El ${decirDia(pedida)} tengo estas horas:` : `${pedida ? `Para el ${decirDia(pedida)} no me queda hora. ` : ''}Estas son las próximas horas libres. Si prefiere otro día, escríbalo.`;
  return { m: { texto: aviso ? `${aviso}\n\n${texto}` : texto, opciones: [...dias.flatMap((d) => d.horas.map((h) => botonMia('h', `${est.id}:${d.fecha}:${h}`, decirHora(h), decirDia(d.fecha)))), botonMia('igual', est.id!, 'Dejarla así')] }, cita: { ...est, paso: 'dia' } };
}

export async function proponerMia(est: EstadoCita, fecha: string, hora: string): Promise<Respuesta> {
  const v = await verMia(est, est.id!);
  if (v.persona) return v;
  return { m: { texto: `${v.m.texto.split('\n\n')[0]}\n\n¿La cambio para el ${cuando(fecha, hora)}?`, opciones: [botonMia('si', `${est.id}:${fecha}:${hora}`, 'Sí, cambiarla'), botonMia('cambiar', est.id!, 'Ver otras horas'), botonMia('igual', est.id!, 'Dejarla así')] }, cita: { ...est, paso: 'mover', fecha, hora } };
}

async function hacer(c: Conversacion, est: EstadoCita, i: object, bien: string): Promise<Respuesta> {
  try {
    await accionMiCita({ c: tokenCita(est.id!), ...i }, '', nombreCanal(c), nombreCanal(c));
    return { m: { texto: bien, opciones: [] }, cita: null };
  } catch (x) {
    if (!(x instanceof HttpError) || x.status >= 500) throw x;
    if (x.codigo === 'limite' || x.codigo === 'bloqueada' || x.codigo === 'no_encontrado') return conPersona(`Esta cita no la puedo cambiar más por aquí. ${PASO_CLINICA}`);
    return horasDeMia(est, '', '', x.codigo === 'ocupada' ? 'Esa hora se acaba de ocupar; su cita sigue como estaba.' : 'Esa hora ya no se puede elegir; su cita sigue como estaba.');
  }
}
export const cancelarMia = (c: Conversacion, est: EstadoCita) => hacer(c, est, { accion: 'cancelar' }, 'Su cita quedó cancelada. Cuando quiera otra, escriba «quiero una cita».');
export const moverMia = (c: Conversacion, est: EstadoCita) => hacer(c, est, { accion: 'cambiar', fecha: est.fecha, hora: est.hora }, `Listo, su cita quedó para el ${cuando(est.fecha, est.hora)} Le esperamos.`);

import { NOMBRE_CHAT, formatoTelefono, type ConfigReserva } from '@ecovita/shared';
import { env } from '@/lib/env';
import { resumenError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { ej, num } from '@/lib/pg';
import { configReserva } from '../agenda/web/publico';
import { olvidarContadores } from '../marco/contadores';
import { LINEA_SALUD_MENTAL, TEXTO_CRISIS, TEXTO_EMERGENCIA, alarma, type Alarma } from '../recepcion/alarmas';
import { citasEnChat, iaRecepcion, quienRecibe } from '../recepcion/ajustes';
import { decirDia, decirHora, textoHorario } from '../recepcion/frases';
import { tareaRecepcion } from '../recepcion/mensaje';
import { contestar } from '../recepcion/responder';
import { anotarUso } from '../recepcion/uso';
import { cuentaDe, enviadosMes, topeMes } from './ajustes';
import { personasChat } from './bandeja';
import { ESPERA, SIN_CITA, borrarTexto, anotarAviso, anotarEco, cargar, guardarEntrante, mandar, type Conversacion } from './datos';
import { atenderCita, empezarMiCita, type Respuesta } from './citas';
import { atenderSiNo } from './confirmar';
import { PERSONA, armar, leerAccion, type Accion, type Saliente } from './formato';
import { PIDE_DATO, RECORDAR, vigente } from './pasos';
import { respuestaSiNo } from './siNo';
import { nombreInstagram, nombreMessenger, type Cuenta } from './meta';
import { anunciar } from './vivo';
import type { Entrante, Lote } from './webhook';

/**
 * eco-8b · Atiende lo que escriben por WhatsApp, Instagram y Messenger con la misma recepcionista de la página de reservas. Un mensaje por
 * cada uno que llega. Las alarmas se contestan siempre, aunque la conversación la lleve una persona.
 */
const HORAS_PERSONA = 12, MAX_HORA = 30, VIEJO_MS = 10 * 60_000;
const colas = new Map<number, Promise<void>>();

/** Guarda todo antes de contestarle a Meta (si la base falla, Meta lo vuelve a mandar) y atiende después, en orden por persona. */
export async function recibir(lote: Lote): Promise<void> {
  for (const e of lote.entrantes) {
    const g = await guardarEntrante(e);
    if (!g) continue;
    anunciar();
    const antes = colas.get(g.id) ?? Promise.resolve();
    const esta = antes.then(() => atender(g.id, e, g.nueva)).catch((x: unknown) => fallo(g.id, x));
    colas.set(g.id, esta);
    void esta.finally(() => { if (colas.get(g.id) === esta) colas.delete(g.id); });
  }
  for (const a of lote.avisos) await anotarAviso(a);
  for (const e of lote.ecos) await anotarEco(e);
  for (const x of lote.borrados) await borrarTexto(x);
  if (lote.borrados.length) anunciar();
}
async function fallo(id: number, x: unknown) {
  console.error('[conversaciones]', resumenError(x));
  await ej(`UPDATE sistema.conversaciones SET ${ESPERA} WHERE id = :id`, { id }).catch(() => 0);
  anunciar();
}

const quien = (c: Conversacion) => c.nombre || (c.canal === 'whatsapp' ? telefonoDe(c.contacto) ?? 'Paciente' : 'Paciente');
/** (809) 555-0100, o el número completo si es de otro país; null si la persona lo esconde. */
export const telefonoDe = (contacto: string): string | null => (/^1\d{10}$/.test(contacto) ? formatoTelefono(contacto.slice(1)) : /^\d+$/.test(contacto) ? `+${contacto}` : null);

/** Necesita a alguien de la clínica: sale en la bandeja y, si no estaba ya esperando, le llega la tarea a quien atiende. */
async function avisarClinica(c: Conversacion, urgente: Alarma = null, callar = false, sinContestar = false) {
  await ej(`UPDATE sistema.conversaciones SET ${ESPERA}${urgente ? ', urgente = true' : ''}${callar ? `, estado = 'persona', persona_en = now()` : ''} WHERE id = :id`, { id: c.id });
  olvidarContadores();
  anunciar();
  // Una emergencia siempre avisa; si sigue esperando y es más de lo mismo, una tarea cada 15 minutos y no una por mensaje
  const primera = !!urgente && (await permitir(`chat-urgente:${c.id}:${urgente}`, 1, 900));
  if (c.pendiente && !primera) return;
  // Le llega a quien la lleva; si no es de nadie, a quien recibe los avisos. Una urgencia, a los dos
  const suya = c.atiende_id && (await personasChat()).some((x) => x.id === c.atiende_id) ? c.atiende_id : 0, recibe = !suya || urgente ? await quienRecibe() : 0;
  for (const uid of new Set([suya, recibe].filter(Boolean))) await tareaRecepcion(uid, `${urgente ? 'URGENTE: contestar' : 'Contestar'} a ${quien(c)} por ${NOMBRE_CHAT[c.canal]}`,
    `${urgente ? `Escribió algo que puede ser una emergencia. ${sinContestar ? 'No se le ha contestado: llámale o escríbele ya.' : 'La recepcionista ya le indicó llamar al 911.'}` : 'Pidió hablar con alguien de la clínica o necesita ayuda.'}\n\nLee y contesta en Conversaciones${env().APP_URL ? `: ${env().APP_URL.replace(/\/$/, '')}/conversaciones?ver=${c.id}` : '.'}`, !!urgente);
}

/** Lo que tocó, lo que escribió como número de la lista (Instagram y Messenger) o su texto. */
export function accionDe(e: Pick<Entrante, 'boton' | 'texto' | 'canal'>, menu: readonly string[] = []): Accion {
  const n = e.canal !== 'whatsapp' ? /^\s*(\d{1,2})\s*[.)]?\s*$/.exec(e.texto) : null;
  const id = e.boton ?? (n ? menu[Number(n[1]) - 1] : undefined);
  return (id ? leerAccion(id) : null) ?? { que: 'texto', texto: e.texto };
}
export function enlaceReserva(item: number, fecha: string, hora: string): string {
  const base = env().APP_URL.replace(/\/$/, '');
  return `${base}/reservar?${new URLSearchParams({ item: String(item), fecha, hora })}`;
}

async function pensar(cfg: ConfigReserva, c: Conversacion, e: Entrante, citas: boolean): Promise<{ m: Saliente; contexto: object; persona?: boolean; grave?: Alarma }> {
  const ctx = { item: 0, fecha: '', turno: '' as const, ...c.contexto }, a = accionDe(e, c.contexto.menu);
  const conPersona = (texto: string) => ({ m: { texto, opciones: [] }, contexto: {}, persona: true });
  const conCita = (x: Respuesta) => ({ m: x.m, persona: x.persona, contexto: x.persona ? {} : { ...ctx, ...x.ctx, cita: x.cita ?? undefined, menu: x.m.opciones.map((o) => o.id) } });
  if (a.que === 'persona') return conPersona(textoPersona(cfg));
  // Ronda 5: los pasos de la reserva van antes que todo lo demás y nunca pasan por la IA
  const paso = citas ? await atenderCita(cfg, c, e, a) : null, abierta = citas ? vigente(c.contexto.cita) : null;
  if (paso) return conCita(paso);
  if (a.que === 'turno') {
    const s = cfg.servicios.find((x) => x.id === a.item);
    if (s) return { contexto: { item: a.item, fecha: a.fecha }, m: { opciones: [], enlace: { titulo: 'Reservar', url: enlaceReserva(a.item, a.fecha, a.hora) },
      texto: `${s.nombre}, ${decirDia(a.fecha)} a las ${decirHora(a.hora)} Complete sus datos en este enlace: el turno queda reservado cuando termine.` } };
  }
  if (a.que === 'texto' && e.adjunto) return { contexto: c.contexto, m: { texto: 'Por aquí solo puedo leer mensajes escritos. Escríbame qué necesita o, si prefiere, le paso con alguien de la clínica. Por favor, no envíe resultados ni fotos médicas.', opciones: [{ id: 't:Quiero una cita', titulo: 'Quiero una cita' }, PERSONA] } };
  // Ronda 5: mientras escribe su nombre, su teléfono o su seguro, nada va a la IA
  const k = abierta && PIDE_DATO.has(abierta.paso) ? null : await iaRecepcion();
  const { r, tema, alarma: grave } = await contestar(cfg, { texto: a.que === 'texto' ? a.texto : e.texto, elige: a.que === 'servicio' ? a.id : 0, contexto: { item: ctx.item, fecha: ctx.fecha, turno: ctx.turno } }, true, { citas, ia: k && { c: k, quien: `chat-${c.id}` } });
  if (tema === 'persona') return conPersona(textoPersona(cfg));
  // La IA vio una emergencia que las reglas no: lo mismo que si la hubieran visto ellas
  if (grave) return { m: { opciones: [], texto: r.linea ? `${r.texto}\n\n${r.linea.nombre}: ${r.linea.numero}` : r.texto }, contexto: {}, grave };
  const mia = citas && tema === 'mi_cita' ? empezarMiCita(c) : null;
  if (mia) return conCita(mia);
  const m = armar(r, cfg.clinica);
  // Preguntó otra cosa a media reserva: sigue abierta y se le recuerda. Si pidió otras horas, elige de ahí
  const cita = abierta && (r.turnos?.length && !abierta.ids ? { ...abierta, paso: 'hora' as const } : abierta), recordar = cita && !r.turnos?.length && RECORDAR[cita.paso];
  if (recordar) m.texto = `${m.texto}\n\n${recordar}`;
  return { m, contexto: { ...r.contexto, menu: m.opciones.map((x) => x.id), ...(cita && { cita }) } };
}
const textoPersona = (cfg: ConfigReserva) => `Le paso con alguien de la clínica, que le contesta por aquí en cuanto pueda. ${textoHorario(cfg.horario)}\n\nSi es una emergencia, llame al 911.`;
const bienvenida = (cfg: ConfigReserva, conIa: boolean) => `Le atiende la recepcionista en línea${cfg.clinica.nombre ? ` de ${cfg.clinica.nombre}` : ''}, una asistente automática${conIa ? '; una inteligencia artificial puede ayudar a entender lo que escribe' : ''}. No envíe por aquí datos médicos.${env().APP_URL ? ` Aviso de privacidad: ${env().APP_URL.replace(/\/$/, '')}/privacidad` : ''}`;

/** Instagram y Messenger no mandan el nombre con el mensaje: se pregunta la primera vez. */
async function ponerNombre(cuenta: Cuenta, c: Conversacion) {
  if (c.canal === 'whatsapp') return;
  c.nombre = await (c.canal === 'instagram' ? nombreInstagram(cuenta.token, c.contacto) : nombreMessenger(cuenta, c.contacto));
  if (c.nombre) await ej('UPDATE sistema.conversaciones SET nombre = :n WHERE id = :id', { n: c.nombre, id: c.id });
  anunciar();
}

export async function atender(id: number, e: Entrante, nueva = false): Promise<void> {
  const cuenta = await cuentaDe(e.canal), c = await cargar(id);
  if (!cuenta || !c) return;
  const grave = e.boton ? null : alarma(e.texto);
  // Una emergencia se contesta antes de preguntarle a Meta cómo se llama
  if (nueva && !grave) await ponerNombre(cuenta, c);
  // Llegó tarde (el servidor estuvo apagado): una respuesta automática ya no viene al caso
  if (Date.now() - e.en.getTime() > VIEJO_MS) return avisarClinica(c, grave, false, true);
  const recientes = Number(await num(`SELECT count(*) FROM sistema.conversacion_mensajes WHERE conversacion_id = :id AND autor = 'paciente' AND creado_en > now() - interval '1 hour'`, { id }));
  if (grave) await ej(`UPDATE sistema.conversaciones SET ${SIN_CITA} WHERE id = :id`, { id });
  if (grave && recientes <= MAX_HORA) {
    await anotarUso('emergencia', grave);
    await avisarClinica(c, grave);
    await mandar(cuenta, c, { opciones: [], texto: grave === 'crisis' ? `${TEXTO_CRISIS}\n\n${LINEA_SALUD_MENTAL.nombre}: ${LINEA_SALUD_MENTAL.numero}` : TEXTO_EMERGENCIA }, 'recepcionista');
    if (nueva) await ponerNombre(cuenta, c);
    return;
  }
  const conPersona = c.estado === 'persona' && Date.now() - (c.persona_en?.getTime() ?? 0) < HORAS_PERSONA * 3600_000;
  // Dos robots contestándose, o el tope del mes: la recepcionista se calla y lo ve la clínica
  if (conPersona || recientes > MAX_HORA || (e.canal === 'whatsapp' && Number(await enviadosMes()) >= (await topeMes()))) return avisarClinica(c, grave, !conPersona, true);
  if (c.estado === 'persona') await ej(`UPDATE sistema.conversaciones SET estado = 'auto', persona_en = NULL WHERE id = :id`, { id });
  // Tanda L: «SÍ» o «NO» al recordatorio de la cita
  const citas = await citasEnChat();
  // A media reserva, «sí» o «no» contesta a lo último que se le preguntó: la cita del chat o un recordatorio que llegó después
  const abierta = citas ? vigente(c.contexto.cita) : null, espera = abierta && (['seguro', 'resumen', 'mia', 'cancelar', 'mover'].includes(abierta.paso) || respuestaSiNo(e.texto) === 'no');
  const sn = e.boton ? null : await atenderSiNo(c, e.texto, espera ? abierta.en : 0);
  if (sn) {
    if (sn.clinica) await avisarClinica(c, null, true);
    await mandar(cuenta, c, { opciones: [], texto: sn.texto }, 'recepcionista');
    return;
  }

  const cfg = await configReserva(), { m, contexto, persona, grave: vista } = await pensar(cfg, c, e, citas);
  if (!c.avisada && !vista) m.texto = `${bienvenida(cfg, !!(await iaRecepcion()))}\n\n${m.texto}`;
  await ej('UPDATE sistema.conversaciones SET contexto = :x::jsonb, avisada = avisada OR :a WHERE id = :id', { id, x: JSON.stringify(contexto), a: !vista });
  if (vista) await avisarClinica(c, vista);
  if (persona) await avisarClinica(c, null, true);
  if (!(await mandar(cuenta, c, m, 'recepcionista')).ok && !persona) await avisarClinica(c);
}

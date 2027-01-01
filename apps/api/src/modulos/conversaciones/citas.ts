import { NOMBRE_CHAT, type ConfigReserva, type ContextoRecepcion } from '@ecovita/shared';
import { env } from '@/lib/env';
import { HttpError } from '@/lib/http';
import { intentos, permitir } from '@/lib/limites';
import { ahoraRd } from '../agenda/comun';
import { enlaceCita } from '../agenda/web/enlace';
import { esperaDesdeWeb } from '../agenda/web/esperaWeb';
import { reservar } from '../agenda/web/reserva';
import { guardarChat } from '../agenda/web/reservaV2';
import { entender } from '../recepcion/entender';
import { arsDe, contestar } from '../recepcion/responder';
import type { Conversacion } from './datos';
import { PERSONA, armar, type Accion, type Saliente } from './formato';
import { buscarMias, cancelarMia, cualMia, horasDeMia, moverMia, proponerMia, verMia } from './miCita';
import { normalizar } from '../eco/texto';
import { botonConfirmar, despedida, esDejar, esPregunta, nombreDe, opcion, preguntar, telefonoEscrito, vigente, type EstadoCita } from './pasos';
import { respuestaSiNo } from './siNo';
import type { Entrante } from './webhook';

/**
 * Ronda 5 (Carlos, 1-ene-2027) · Reservar, cambiar, cancelar y la lista de espera sin salir de WhatsApp, Instagram o Messenger. Son pasos
 * fijos, sin IA: lo que el paciente escribe aquí (su nombre, su teléfono) nunca se manda a ninguna. Por WhatsApp el teléfono lo
 * verifica Meta y la cita queda confirmada; por Instagram y Messenger lo escribe la persona y la clínica la confirma.
 */
export interface Respuesta { m: Saliente; /** `null`: se terminó. */ cita: EstadoCita | null; ctx?: Partial<ContextoRecepcion>; /** Sigue alguien de la clínica. */ persona?: boolean }
export type Cfg = ConfigReserva;
export const QUIERO = { id: 't:Quiero una cita', titulo: 'Quiero una cita' };
/** El teléfono de quien escribe, si Meta lo verifica y no lo esconde: 10 dígitos de aquí o el número completo de otro país. */
export const telefonoPropio = (c: Pick<Conversacion, 'canal' | 'contacto'>): string | null => (c.canal === 'whatsapp' && /^\d{10,15}$/.test(c.contacto) ? c.contacto.replace(/^1(?=\d{10}$)/, '') : null);
export const nombreCanal = (c: Pick<Conversacion, 'canal'>) => `el chat de ${NOMBRE_CHAT[c.canal]}`;
const dicho = (texto: string, opciones: Saliente['opciones'] = []): Saliente => ({ texto, opciones });
const acabar = (texto: string, opciones: Saliente['opciones'] = [QUIERO]): Respuesta => ({ m: dicho(texto, opciones), cita: null });

/** Lo que toca según lo que falta: nombre, teléfono, seguro o revisar. */
function seguir(cfg: Cfg, c: Conversacion, e: EstadoCita, aviso = ''): Respuesta {
  const x: EstadoCita = { ...e, en: Date.now(), tel: e.tel ?? telefonoPropio(c) ?? undefined };
  x.paso = !x.nombre ? 'nombre' : !x.tel ? 'tel' : x.ars === undefined && !x.seguro && cfg.ars.length ? 'seguro' : 'resumen';
  const m = preguntar(cfg, x, c.nombre, env().APP_URL.replace(/\/$/, ''), c.canal === 'whatsapp');
  return { m: aviso ? { ...m, texto: `${aviso}\n\n${m.texto}` } : m, cita: x, ctx: { item: x.item, fecha: x.fecha } };
}
/** Otras horas del mismo servicio, sin perder el nombre ni el seguro. */
async function otrasHoras(cfg: Cfg, e: EstadoCita, aviso = ''): Promise<Respuesta> {
  const { r } = await contestar(cfg, { texto: '', elige: e.item, contexto: { item: e.item, fecha: e.fecha, turno: '' } }, true, { citas: true, prueba: true }), m = armar(r, cfg.clinica);
  return { m: aviso ? { ...m, texto: `${aviso}\n\n${m.texto}` } : m, cita: { ...e, paso: 'hora', en: Date.now() }, ctx: r.contexto };
}

async function crear(cfg: Cfg, c: Conversacion, e: EstadoCita): Promise<Respuesta> {
  const s = cfg.servicios.find((x) => x.id === e.item);
  if (!s) return acabar('Ese servicio ya no se reserva en línea. Le puedo buscar otro.');
  const wa = c.canal === 'whatsapp', propio = telefonoPropio(c), verificado = !!propio && e.tel === propio;
  // Una hora que se acaba de ocupar no gasta el cupo: se cuentan aparte los intentos y las citas hechas
  if ((await intentos(`chat-cita:${c.id}`, 86_400)) >= (wa ? 5 : 2) || !(await permitir(`chat-cita-intento:${c.id}`, 15, 86_400))) return { ...acabar('Por hoy no puedo reservar más citas por aquí. Le paso con alguien de la clínica.', []), persona: true };
  try {
    const r = await reservar({ nombre: e.nombre!, documento: '', email: '', telefono: e.tel!, fecha: e.fecha, hora: e.hora, item_id: e.item, estudio: s.nombre, mensaje: e.seguro ? `Seguro que indicó: ${e.seguro}` : '' },
      { estado: verificado ? 'confirmada' : 'pendiente', canal: 'recepcionista', nota: `Reservó en ${nombreCanal(c)}`, desde: nombreCanal(c), guardar: (t, id) => guardarChat(t, id, { ars: e.ars ?? 0, whatsapp: wa, idioma: 'es', recordatorios: wa }, '', nombreCanal(c)) }, '', nombreCanal(c));
    await permitir(`chat-cita:${c.id}`, 50, 86_400);
    return { m: despedida(cfg, e, r.estado, enlaceCita(r.id), wa && verificado), cita: null };
  } catch (x) {
    if (!(x instanceof HttpError) || x.status >= 500) throw x;
    if (x.codigo === 'repetida') return { ...acabar('No pude completar la reserva con estos datos. Le paso con alguien de la clínica, que se la agenda por aquí.', []), persona: true };
    return otrasHoras(cfg, e, x.codigo === 'ocupada' ? 'Esa hora se acaba de ocupar. Le busco otra.' : 'Esa hora ya no se puede reservar. Le busco otra.');
  }
}

async function esperar(c: Conversacion, e: EstadoCita): Promise<Respuesta> {
  const tel = e.tel ?? telefonoPropio(c);
  if (!tel) return { m: preguntar({ servicios: [], ars: [], clinica: {} as Cfg['clinica'] }, { ...e, paso: 'e_tel' }, '', '', false), cita: { ...e, paso: 'e_tel', en: Date.now() } };
  if (!(await permitir(`chat-espera:${c.id}`, 3, 86_400))) return acabar('Ya le anoté en la lista de espera. La clínica le avisa si se libera una hora.', []);
  const r = await esperaDesdeWeb({ nombre: e.nombre, telefono: tel, item: e.item, preferencia: e.turno }, '', nombreCanal(c), `Pidió en ${nombreCanal(c)}`);
  return acabar(`A nombre de ${e.nombre}. ${r.msg}`);
}

/** «Cambiar mi cita», «no puedo ir»: antes de enseñar nada, confirma un dato. Solo con el teléfono que verifica WhatsApp. */
export function empezarMiCita(c: Conversacion): Respuesta | null {
  if (!telefonoPropio(c)) return null;
  return { m: dicho('Con gusto. Para cuidar sus datos, escriba nombre y apellido del paciente de la cita. Solo busco las que se reservaron con este mismo teléfono.', [{ id: 'p', titulo: 'Hablar con alguien' }]), cita: { paso: 'dato', en: Date.now(), item: 0, fecha: '', hora: '' } };
}

/** El paso que toca, o `null` si lo que dijo no es de la reserva (lo contesta la recepcionista de siempre). */
export async function atenderCita(cfg: Cfg, c: Conversacion, e: Pick<Entrante, 'texto' | 'boton' | 'adjunto'>, a: Accion): Promise<Respuesta | null> {
  const est = vigente(c.contexto.cita);
  if (a.que === 'turno') {
    if (!cfg.servicios.some((x) => x.id === a.item)) return null;
    return seguir(cfg, c, { nombre: est?.nombre, tel: est?.tel, ars: est?.ars, seguro: est?.seguro, paso: 'nombre', en: 0, item: a.item, fecha: a.fecha, hora: a.hora });
  }
  if (a.que === 'cita') return tocar(cfg, c, est, a.id);
  // Un botón de pregunta («Otro servicio») no es su nombre
  if (a.que !== 'texto' || !est || e.adjunto || e.boton || a.texto !== e.texto) return null;
  return escribir(cfg, c, est, a.texto.trim());
}

async function tocar(cfg: Cfg, c: Conversacion, est: EstadoCita | null, id: string): Promise<Respuesta | null> {
  if (id === 'espera') {
    const e: EstadoCita = { paso: 'e_nombre', en: Date.now(), item: c.contexto.item ?? est?.item ?? 0, fecha: '', hora: '', turno: c.contexto.turno, nombre: est?.nombre, tel: est?.tel };
    return e.nombre ? esperar(c, e) : { m: preguntar(cfg, e, c.nombre, '', false), cita: e };
  }
  if (!est) return acabar('Esa opción ya venció. ¿En qué le ayudo?', [QUIERO, { id: 't:Cambiar mi cita', titulo: 'Cambiar mi cita' }]);
  if (id === 'no') return dejar(est);
  const de = (p: EstadoCita['paso']) => est.paso === p, yo = nombreDe(c.nombre);
  if (id === 'yo' && yo) { if (de('nombre')) return seguir(cfg, c, { ...est, nombre: yo }); if (de('e_nombre')) return esperar(c, { ...est, nombre: yo }); }
  if (de('seguro') && id === 'sin') return seguir(cfg, c, { ...est, ars: 0 });
  const ars = /^ars:(\d+)$/.exec(id);
  if (de('seguro') && ars && cfg.ars.some((x) => x.id === Number(ars[1]))) return seguir(cfg, c, { ...est, ars: Number(ars[1]) });
  if (de('resumen') && id === 'hora') return otrasHoras(cfg, est);
  if (de('resumen') && id === botonConfirmar(est)) return crear(cfg, c, est);
  const mia = /^mi:(ver|cambiar|cancelar|igual|si|h)(?::(.+))?$/.exec(id);
  if (mia && est.ids?.length) {
    const [, que, x = ''] = mia;
    if (que === 'igual') return dejar(est);
    if (que === 'ver' && est.ids.includes(Number(x))) return verMia(est, Number(x));
    // Un botón viejo de otra cita no toca esta
    if (est.id && Number(x.split(':')[0]) === est.id) {
      if (que === 'cambiar') return horasDeMia(est);
      if (que === 'cancelar') return cualMia(est);
      if (que === 'h') { const h = /^\d+:(\d{4}-\d{2}-\d{2}):(\d{2}:\d{2})$/.exec(x); if (h) return proponerMia(est, h[1]!, h[2]!); }
      if (que === 'si' && de('cancelar') && x === `${est.id}:x`) return cancelarMia(c, est);
      if (que === 'si' && de('mover') && x === `${est.id}:${est.fecha}:${est.hora}`) return moverMia(c, est);
    }
  }
  return repetir(cfg, c, est);
}
/** Tocó algo de antes: se le enseña otra vez en qué va. */
function repetir(cfg: Cfg, c: Conversacion, e: EstadoCita): Respuesta | Promise<Respuesta> {
  const aviso = 'Eso era de un mensaje anterior.';
  if (e.ids?.length) return e.id ? verMia(e, e.id, aviso) : acabar(`${aviso} ¿En qué le ayudo?`);
  if (e.paso === 'hora') return otrasHoras(cfg, e, aviso);
  if (e.paso === 'dato') return empezarMiCita(c) ?? acabar(aviso);
  if (e.paso === 'e_nombre' || e.paso === 'e_tel') return { m: preguntar(cfg, e, c.nombre, '', false), cita: e };
  return seguir(cfg, c, e, aviso);
}
const dejar = (e: EstadoCita): Respuesta => (e.ids?.length ? acabar('Está bien, su cita sigue igual. Si necesita algo más, aquí estoy.', [])
  : e.paso === 'dato' ? acabar('Está bien. ¿En qué más le ayudo?') : e.paso.startsWith('e_') ? acabar('Está bien, no le anoté.') : acabar('Está bien, no reservé nada. Cuando quiera, le busco otra hora.'));

/** Con las mismas reglas que la recepcionista, sin servicios: «Julio Medina» no es una fecha. */
export const pideAlgo = (t: string) => { const e = entender(t, [], ahoraRd()); return !!e.tema && e.tema !== 'saludo' && e.tema !== 'reservar'; };

/** Con su cita abierta: «cancelar» pide cancelarla (y pregunta antes), no salir; «mejor el martes» busca otra hora. */
function escribirMia(c: Conversacion, est: EstadoCita, t: string, sn: 'si' | 'no' | null): Promise<Respuesta> | Respuesta | null {
  const n = normalizar(t), cancelar = /^(si )?(quiero )?(cancelar|cancela|cancelarla|cancelala|cancelenla|anular|anularla)( (la|mi|esa|esta) cita| cita)?$/.test(n);
  if (est.paso === 'cancelar' && (cancelar || sn === 'si')) return cancelarMia(c, est);
  if (cancelar) return cualMia(est);
  if (est.paso === 'mover' && sn === 'si') return moverMia(c, est);
  if (sn === 'no' || /^no\b.{0,25}$/.test(n) || esDejar(t)) return dejar(est);
  const x = entender(t, [], ahoraRd());
  return x.fecha || x.turno || /^(quiero )?(cambiar|cambiarla|moverla|mover|otra hora|otro dia)\b/.test(n) ? horasDeMia(est, x.fecha, x.turno) : null;
}

async function escribir(cfg: Cfg, c: Conversacion, est: EstadoCita, t: string): Promise<Respuesta | null> {
  const sn = respuestaSiNo(t), otraVez = (aviso: string): Respuesta => { const r = { m: preguntar(cfg, est, c.nombre, '', false), cita: est }; return { ...r, m: { texto: `${aviso} Si es una emergencia, llame al 911.`, opciones: r.m.opciones.length < 10 ? [...r.m.opciones, PERSONA] : r.m.opciones } }; };
  if (est.id && ['mia', 'dia', 'cancelar', 'mover'].includes(est.paso)) return escribirMia(c, est, t, sn);
  // «No» también contesta a «¿Va a usar seguro?»
  if (est.paso === 'seguro' && /^(no|ninguno|ninguna|sin|privad[oa]|no tengo)\b/i.test(t)) return seguir(cfg, c, { ...est, ars: 0 });
  if (esDejar(t) || (est.paso === 'resumen' && sn === 'no')) return dejar(est);
  // «Póngame en la lista de espera» tiene forma de nombre, pero pide otra cosa
  const otraCosa = esPregunta(t) || pideAlgo(t);
  switch (est.paso) {
    case 'nombre': case 'e_nombre': {
      const nombre = otraCosa ? null : nombreDe(t);
      if (nombre) return est.paso === 'nombre' ? seguir(cfg, c, { ...est, nombre }) : esperar(c, { ...est, nombre });
      return otraCosa ? null : otraVez('Escriba nombre y apellido, solo con letras. Ejemplo: Ana Pérez.');
    }
    case 'tel': case 'e_tel': {
      const tel = telefonoEscrito(t);
      if (tel) return est.paso === 'tel' ? seguir(cfg, c, { ...est, tel }) : esperar(c, { ...est, tel });
      return otraCosa ? null : otraVez('Escriba un teléfono de 10 dígitos. Ejemplo: 809 555 0100.');
    }
    case 'seguro': {
      const ars = arsDe(cfg, t);
      if (ars) return seguir(cfg, c, { ...est, ars: ars.id });
      const x = entender(t, [], ahoraRd());
      if (x.fecha || (otraCosa && (x.tema !== 'seguro' || esPregunta(t)))) return null;
      // Uno que no está en la lista se anota tal cual y la clínica lo confirma, si de verdad parece un seguro
      const seguro = t.replace(/[<>\n]/g, ' ').trim();
      return sn || !/\p{L}{3}/u.test(seguro) || seguro.length > 40 || seguro.split(/\s+/).length > 4 || /\b(mi|mis|se|no|esta|estoy|favor)\b/.test(normalizar(seguro))
        ? otraVez('¿Cuál es su seguro? Escriba el nombre de su ARS o «sin seguro».') : seguir(cfg, c, { ...est, seguro });
    }
    case 'resumen': return sn === 'si' ? crear(cfg, c, est) : null;
    case 'dato': return otraCosa ? null : buscarMias(c, est, t);
    default: return null;
  }
}
/** Al cambiar de cita se usa el mismo botón con el número de la cita, que no prueba nada: lo que vale es lo que ya se verificó. */
export const botonMia = (que: string, resto: string | number, titulo: string, grupo?: string) => ({ ...opcion(`mi:${que}:${resto}`, titulo), ...(grupo && { grupo }) });

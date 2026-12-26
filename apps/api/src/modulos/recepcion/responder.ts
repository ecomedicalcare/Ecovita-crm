import { preguntaRecepcionSchema, type ConfigReserva, type ContextoRecepcion, type RespuestaRecepcion, type ServicioWeb, type TurnosRecepcion } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ahoraRd, hoyRd, sumarDias } from '../agenda/comun';
import { configReserva, horasReserva, semanaReserva } from '../agenda/web/publico';
import { LINEA_SALUD_MENTAL, TEXTO_CRISIS, TEXTO_EMERGENCIA, alarma } from './alarmas';
import { entender, respuestaClinica, type Entendido } from './entender';
import { decirDia, decirHora, dinero, listar, textoHorario } from './frases';
import { normalizar } from '../eco/texto';
import { anotarUso, respuestasGuardadas } from './uso';

/**
 * eco-8 · La recepcionista de la página de reservas. Solo dice lo que está en el catálogo, el horario y la Agenda; no da
 * consejos médicos, no enseña datos de nadie y no pide los del paciente. Reserva la persona, en el formulario de siempre.
 */
type R = Omit<RespuestaRecepcion, 'contexto' | 'opciones'> & { opciones?: string[]; contexto?: Partial<ContextoRecepcion> };
const MAX_SERVICIOS = 6, MAX_HORAS = 6, MAX_DIAS = 3;
const INICIO = ['Quiero una cita', '¿Qué servicios tienen?', '¿Cuál es su horario?', '¿Dónde están?'];
const OTRO = ['Otro servicio'];
const corto = (s: ServicioWeb) => ({ id: s.id, nombre: s.nombre, precio: s.precio, duracion: s.duracion });
const enTurno = (h: string, t: ContextoRecepcion['turno']) => !t || (t === 'manana' ? h < '12:00' : h >= '12:00');

export async function responder(cuerpo: unknown): Promise<RespuestaRecepcion> {
  const p = preguntaRecepcionSchema.safeParse(cuerpo);
  if (!p.success) throw new HttpError(422, p.error.issues[0]?.message ?? 'Escriba su pregunta.', 'texto');
  const cfg = await configReserva();
  if (!cfg.recepcion) throw new HttpError(409, 'La recepcionista en línea está apagada. Llame a la clínica.', 'apagada');
  return (await contestar(cfg, p.data, cfg.recepcion.llamada)).r;
}

/** La misma cabeza para la página, WhatsApp e Instagram (eco-8b). `llamada`: ese canal puede pasar con una persona. */
export async function contestar(cfg: ConfigReserva, { texto, contexto, elige }: { texto: string; contexto: ContextoRecepcion; elige: number }, llamada: boolean): Promise<{ r: RespuestaRecepcion; tema: string | null }> {
  const fin = (r: R, tema: string | null = null) => ({ tema, r: { ...r, llamada: !!r.llamada && llamada, opciones: r.opciones ?? [], contexto: { ...contexto, ...r.contexto } } });

  const a = elige ? null : alarma(texto);
  if (a) {
    await anotarUso('emergencia', a);
    return fin({ texto: a === 'crisis' ? TEXTO_CRISIS : TEXTO_EMERGENCIA, urgente: true, linea: a === 'crisis' ? LINEA_SALUD_MENTAL : undefined, contacto: a === 'emergencia' }, 'alarma');
  }
  if (texto === OTRO[0]) return fin({ ...catalogo(cfg), contexto: { item: 0 } });
  const elegido = elige ? cfg.servicios.find((s) => s.id === elige) : undefined;
  if (elegido) return fin(await turnos(cfg, elegido, { tema: 'reservar', servicios: [elegido], claro: true, exacto: true, fecha: '', hora: null, turno: '' }, contexto));

  const propia = respuestaClinica(texto, await respuestasGuardadas());
  if (propia) { await anotarUso('respuesta', 'clinica'); return fin({ texto: propia.respuesta }); }
  const e = entender(texto, cfg.servicios, ahoraRd());
  // «¿Aceptan Senasa?»: basta el nombre de la ARS
  if (!e.servicios.length && (!e.tema || e.tema === 'reservar') && arsDe(cfg, texto)) e.tema = 'seguro';
  const r = await porTema(cfg, e, texto, contexto);
  await anotarUso(!e.tema || e.tema === 'otro_servicio' ? 'no_entendida' : 'respuesta', e.tema, texto);
  return fin(r, e.tema);
}

async function porTema(cfg: ConfigReserva, e: Entendido, texto: string, ctx: ContextoRecepcion): Promise<R> {
  const k = cfg.clinica, de = ctx.item ? cfg.servicios.find((s) => s.id === ctx.item) : undefined;
  const uno = e.exacto || (e.claro && (e.tema === 'precio' || e.tema === 'preparacion')) ? e.servicios[0]! : e.servicios.length ? undefined : de, varios = e.servicios.length > 0 && !uno;
  const cita = uno ? 'Ver horas libres' : 'Quiero una cita';
  /** Nombró algo que se parece a uno o a varios: que toque el suyo. Nunca se le reserva otro estudio por parecido. */
  const cual = (intro: string): R => ({ texto: e.servicios.length === 1 ? 'Encontré este. ¿Es el que necesita? Si no, escriba su nombre completo o llame a la clínica.' : intro, contacto: e.servicios.length === 1, servicios: e.servicios.slice(0, MAX_SERVICIOS).map(corto), opciones: e.servicios.length > MAX_SERVICIOS ? ['¿Qué servicios tienen?'] : [], contexto: { fecha: e.fecha || ctx.fecha, turno: e.turno || ctx.turno } });
  const busque = cfg.servicios.length > MAX_SERVICIOS ? ' Toque uno o escriba su nombre.' : '';
  switch (e.tema) {
    case 'saludo': return { texto: `¡Hola! Le ayudo a reservar su cita${k.nombre ? ` en ${k.nombre}` : ''} y a resolver sus dudas. ¿Qué necesita?`, opciones: INICIO };
    case 'gracias': return { texto: 'Con gusto. Si necesita algo más, aquí estoy.' };
    case 'persona': return { texto: 'Soy una asistente automática. Si prefiere hablar con una persona, puede comunicarse con la clínica.', contacto: true, llamada: true };
    case 'mi_cita': return { texto: 'Para cambiar o cancelar una cita, use el botón «Cambiar o cancelar» del correo de confirmación que recibió. Si no lo tiene, la clínica lo hace por usted. Por seguridad, aquí no puedo ver las citas de nadie.', contacto: true, llamada: true };
    case 'resultados': return { texto: 'Por seguridad, aquí no puedo ver resultados ni datos de pacientes. La clínica se los entrega.', contacto: true, llamada: true };
    case 'clinico': return { texto: 'No puedo decirle qué tiene ni qué tomar: eso lo valora un médico. Si se siente mal ahora mismo, vaya a la emergencia más cercana o llame al 911. Si puede esperar, le ayudo a sacar una cita.', opciones: ['Quiero una cita'], llamada: true };
    case 'seguro': return seguro(cfg, texto, cita);
    case 'ubicacion': return k.direccion ? { texto: `Estamos en ${k.direccion}.`, contacto: true, opciones: ['¿Cuál es su horario?', cita] } : { texto: 'La clínica le da la dirección por teléfono.', contacto: true };
    case 'contacto': return { texto: k.telefono || k.whatsapp ? 'Puede comunicarse con la clínica por aquí:' : 'La clínica no ha publicado su teléfono en esta página.', contacto: true, llamada: true };
    case 'horario': return { texto: await conDia(cfg, e), contacto: !cfg.horario.length, opciones: [cita] };
    case 'medico': return { texto: 'En línea se reserva el servicio, el día y la hora. Si quiere que le atienda un médico en particular, la clínica se lo coordina.', contacto: true, llamada: true, opciones: ['¿Qué servicios tienen?'] };
    case 'servicios': return catalogo(cfg);
    case 'precio':
      if (varios) return cual('Tengo varios que se parecen. ¿Cuál necesita?');
      if (!uno) return { ...catalogo(cfg), texto: `¿De qué servicio quiere saber el precio?${busque}` };
      return { texto: `${uno.nombre}: ${uno.precio > 0 ? `${dinero(uno.precio)}${uno.duracion ? `, y dura unos ${uno.duracion} minutos` : ''}. Con seguro, lo que paga depende de su cobertura.` : 'el precio se lo confirma la clínica.'}`, contacto: uno.precio <= 0, opciones: ['¿Qué preparación lleva?', cita], contexto: { item: uno.id } };
    case 'preparacion':
      if (varios) return cual('La preparación depende del servicio. ¿Cuál se va a hacer?');
      if (!uno) return { ...catalogo(cfg), texto: `La preparación depende del servicio. ¿Cuál se va a hacer?${busque}` };
      return uno.preparacion ? { texto: `Preparación para ${uno.nombre}: ${uno.preparacion}`, opciones: [cita], contexto: { item: uno.id } }
        : { texto: `La clínica no ha publicado una preparación para ${uno.nombre}. Confírmelo por teléfono antes de venir.`, contacto: true, llamada: true, opciones: [cita], contexto: { item: uno.id } };
    case 'reservar':
      if (varios) return cual('¿Cuál de estos servicios necesita?');
      if (!uno) return { ...catalogo(cfg), texto: `Con gusto. ¿Qué servicio necesita?${busque}${e.fecha ? ` Después le busco hora para el ${decirDia(e.fecha)}.` : ''}`, contexto: { fecha: e.fecha, turno: e.turno } };
      return turnos(cfg, uno, e, ctx);
    case 'otro_servicio': return { ...catalogo(cfg), texto: 'Ese servicio no está entre los que se reservan en línea. La clínica le confirma si lo hace. Estos sí los puede reservar aquí:', contacto: true, llamada: true };
    default: return { texto: 'Eso no lo sé contestar. Puedo ayudarle con las citas, los servicios, los precios y el horario, o puede hablar con la clínica.', contacto: true, llamada: true, opciones: INICIO.slice(0, 3) };
  }
}

function catalogo(cfg: ConfigReserva): R {
  const s = cfg.servicios;
  if (!s.length) return { texto: 'La clínica no ha publicado sus servicios en línea. Llámela para reservar.', contacto: true, llamada: true };
  const grupos = [...new Set(s.map((x) => x.categoria).filter(Boolean))];
  return { texto: s.length <= MAX_SERVICIOS ? 'Estos son los servicios que puede reservar en línea:' : `Tenemos ${s.length} servicios en línea${grupos.length > 1 ? `, entre ellos ${listar(grupos.slice(0, 5))}` : ''}. Estos son algunos; si busca otro, escriba su nombre.`,
    servicios: s.slice(0, MAX_SERVICIOS).map(corto) };
}

/** La ARS que nombra: «Senasa», «Humano», con o sin «ARS» delante. */
function arsDe(cfg: ConfigReserva, texto: string) {
  const s = ` ${normalizar(texto)} `;
  return cfg.ars.find((a) => { const n = normalizar(a.nombre).replace(/^ars /, ''); return n.length > 2 && s.includes(` ${n} `); });
}

function seguro(cfg: ConfigReserva, texto: string, cita: string): R {
  const dicha = arsDe(cfg, texto);
  const nota = 'La cobertura de cada estudio se la confirma la clínica.';
  if (dicha) return { texto: `Sí, trabajamos con ${dicha.nombre}. ${nota}`, opciones: [cita], contacto: true };
  if (!cfg.ars.length) return { texto: `La clínica le confirma por teléfono con qué seguros trabaja.`, contacto: true, llamada: true };
  const n = cfg.ars.map((a) => a.nombre);
  return { texto: `Trabajamos con ${n.length > 12 ? `${n.slice(0, 12).join(', ')} y ${n.length - 12} más` : listar(n)}. Si no ve la suya, pregunte a la clínica. ${nota}`, contacto: true, opciones: [cita] };
}

async function conDia(cfg: ConfigReserva, e: Entendido): Promise<string> {
  const general = textoHorario(cfg.horario);
  if (!cfg.horario.length || !e.fecha || e.fecha < hoyRd()) return general;
  const h = cfg.horario.find((x) => x.dia === new Date(`${e.fecha}T00:00:00Z`).getUTCDay()), d = (await semanaReserva(e.fecha, 0)).dias[0]!;
  if (!h || /laborable/.test(d.mensaje)) return `El ${decirDia(e.fecha)} no atendemos. ${general}`;
  return `El ${decirDia(e.fecha)} atendemos de ${decirHora(h.abre)} a ${decirHora(h.cierra)}`;
}

/** Horas libres reales del servicio: las del día pedido y, si no hay, las de los días más cercanos. */
async function turnos(cfg: ConfigReserva, s: ServicioWeb, e: Entendido, ctx: ContextoRecepcion): Promise<R> {
  if (!cfg.disponible) return { texto: `Las citas de ${s.nombre} se reservan por teléfono o WhatsApp por ahora.`, contacto: true, llamada: true, contexto: { item: s.id } };
  const hoy = hoyRd(), fecha = e.fecha || ctx.fecha, turno = e.turno || (e.hora || e.fecha ? '' : ctx.turno), limite = sumarDias(hoy, cfg.dias.max);
  const contexto = { item: s.id, fecha: '', turno } as const, parte = turno === 'manana' ? ' en la mañana' : turno === 'tarde' ? ' en la tarde' : '';
  const libres = async (f: string) => (await horasReserva(f, s.id)).horas.filter((h) => h.libre && enTurno(h.hora, turno)).map((h) => h.hora);
  let antes = '';
  if (fecha && fecha < hoy) antes = 'Ese día ya pasó. ';
  else if (fecha && fecha > limite) antes = `En línea se reserva hasta el ${decirDia(limite)}. `;
  else if (fecha) {
    const h = await libres(fecha);
    if (h.length) {
      const exacta = e.hora && h.includes(e.hora);
      // Con una hora pedida, las más cercanas a ella
      const min = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3)), cerca = e.hora ? [...h].sort((x, y) => Math.abs(min(x) - min(e.hora!)) - Math.abs(min(y) - min(e.hora!))) : h;
      const horas = (exacta ? [e.hora!] : cerca.slice(0, MAX_HORAS)).sort();
      return { texto: exacta ? `Sí, el ${decirDia(fecha)} a las ${decirHora(e.hora!)} está libre para ${s.nombre}. Tóquela para reservarla.`
        : `${e.hora ? `A las ${decirHora(e.hora)} no hay turno, pero` : 'Para'} ${e.hora ? '' : `${s.nombre}, `}el ${decirDia(fecha)}${parte} tengo estas horas:`, turnos: [{ fecha, horas }], contexto: { ...contexto, fecha }, opciones: OTRO };
    }
    antes = `El ${decirDia(fecha)}${parte} no quedan turnos para ${s.nombre}. `;
  }
  // Los próximos días con turnos, desde el pedido (o el primero que se puede reservar)
  const dias: TurnosRecepcion[] = [], primero = sumarDias(hoy, cfg.dias.min);
  let desde = fecha && fecha > primero && fecha <= limite ? sumarDias(fecha, 1) : primero;
  for (let i = 0; i < 3 && dias.length < MAX_DIAS && desde <= limite; i++, desde = sumarDias(desde, 7)) {
    for (const d of (await semanaReserva(desde, s.id)).dias) {
      if (!d.libres || dias.length >= MAX_DIAS) continue;
      const h = await libres(d.fecha);
      if (h.length) dias.push({ fecha: d.fecha, horas: h.slice(0, 4) });
    }
  }
  if (!dias.length) return { texto: `${antes}No encontré turnos libres${parte} en las próximas semanas. La clínica puede buscarle un espacio.`, contacto: true, llamada: true, contexto };
  return { texto: `${antes}${antes ? 'Los más cercanos son:' : `Estos son los próximos turnos${parte} para ${s.nombre}:`}`, turnos: dias, contexto, opciones: OTRO };
}

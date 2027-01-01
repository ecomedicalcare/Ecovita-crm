import { preguntaRecepcionSchema, type ComoEntendio, type ConfigReserva, type ContextoRecepcion, type RespuestaRecepcion, type ServicioWeb, type TurnosRecepcion } from '@ecovita/shared';
import { HttpError, resumenError } from '@/lib/http';
import { ahoraRd, hoyRd, sumarDias } from '../agenda/comun';
import { configReserva, horasReserva, semanaReserva } from '../agenda/web/publico';
import { LINEA_SALUD_MENTAL, TEXTO_CRISIS, TEXTO_CRISIS_EN, TEXTO_EMERGENCIA, TEXTO_EMERGENCIA_EN, alarma, type Alarma } from './alarmas';
import { entender, respuestaClinica, nombraOtro, seQuedoCorta, sinEseDia, type Entendido } from './entender';
import { EN, ES, type Dichos } from './dichos';
import { entenderEn, restoEn } from './entenderEn';
import { interpretar, type PedidoIa } from './ia';
import { iaRecepcion } from './ajustes';
import { sacarCuando } from '../eco/cuando';
import { normalizar } from '../eco/texto';
import { anotarUso as anotar, respuestasGuardadas } from './uso';

/**
 * eco-8 · La recepcionista de la página de reservas. Solo dice lo que está en el catálogo, el horario y la Agenda; no da
 * consejos médicos, no enseña datos de nadie y no pide los del paciente. Reserva la persona, en el formulario de siempre.
 */
type R = Omit<RespuestaRecepcion, 'contexto' | 'opciones'> & { opciones?: string[]; contexto?: Partial<ContextoRecepcion> };
const MAX_SERVICIOS = 6, MAX_HORAS = 6, MAX_DIAS = 3;
const corto = (s: ServicioWeb) => ({ id: s.id, nombre: s.nombre, precio: s.precio, duracion: s.duracion });
const enTurno = (h: string, t: ContextoRecepcion['turno']) => !t || (t === 'manana' ? h < '12:00' : h >= '12:00');

export async function responder(cuerpo: unknown, ip = ''): Promise<RespuestaRecepcion> {
  const p = preguntaRecepcionSchema.safeParse(cuerpo);
  if (!p.success) throw new HttpError(422, p.error.issues[0]?.message ?? ES.escriba, 'texto');
  const D = p.data.idioma === 'en' ? EN : ES;
  const cfg = await configReserva();
  if (!cfg.recepcion) throw new HttpError(409, D.apagada, 'apagada');
  const c = await iaRecepcion();
  return (await contestar(cfg, p.data, cfg.recepcion.llamada, { citas: cfg.recepcion.citas, ia: c && { c, quien: ip } })).r;
}

/** `entendio`: lo que se sacó de la frase. `aviso`: por qué la IA no ayudó. `alarma`: la que vio la IA y las reglas no. */
export interface Contestada { r: RespuestaRecepcion; tema: string | null; como: ComoEntendio; entendio: Entendido | null; aviso: string; alarma: Alarma }
/** La misma cabeza para la página, WhatsApp, Instagram y Messenger (eco-8b). `llamada`: ese canal puede pasar con una persona. */
export async function contestar(cfg: ConfigReserva, { texto, contexto, elige, idioma }: { texto: string; contexto: ContextoRecepcion; elige: number; idioma?: 'es' | 'en' }, llamada: boolean, { ia, prueba, citas }: { ia?: PedidoIa | null; prueba?: boolean; /** Ronda 5: reserva y lista de espera en el chat. */ citas?: boolean } = {}): Promise<Contestada> {
  const en = idioma === 'en', D = en ? EN : ES;
  const anotarUso = prueba ? async () => undefined : anotar;
  const fin = (r: R, tema: string | null = null, mas: Partial<Contestada> = {}): Contestada => ({ como: 'reglas', entendio: null, aviso: '', alarma: null, ...mas, tema, r: { ...r, llamada: !!r.llamada && llamada, espera: !!r.espera && !!citas, opciones: r.opciones ?? [], contexto: { ...contexto, ...r.contexto } } });

  const deAlarma = async (a: NonNullable<Alarma>, como: ComoEntendio) => {
    await anotarUso('emergencia', a, '', como === 'ia');
    return fin({ texto: a === 'crisis' ? (en ? TEXTO_CRISIS_EN : TEXTO_CRISIS) : en ? TEXTO_EMERGENCIA_EN : TEXTO_EMERGENCIA, urgente: true, linea: a === 'crisis' ? LINEA_SALUD_MENTAL : undefined, contacto: a === 'emergencia' }, 'alarma', { como, alarma: a });
  };
  const a = elige ? null : alarma(texto);
  if (a) return deAlarma(a, 'reglas');
  if (texto === D.otro) return fin({ ...catalogo(cfg, D), contexto: { item: 0 } });
  const elegido = elige ? cfg.servicios.find((s) => s.id === elige) : undefined;
  if (elegido) return fin(await turnos(cfg, elegido, { tema: 'reservar', servicios: [elegido], claro: true, exacto: true, fecha: '', hora: null, turno: '' }, contexto, D));

  // Las respuestas propias de la clínica están en español
  const propia = en ? null : respuestaClinica(texto, await respuestasGuardadas());
  if (propia) { await anotarUso('respuesta', 'clinica'); return fin({ texto: propia.respuesta }, null, { como: 'clinica' }); }
  let e = (en ? entenderEn : entender)(texto, cfg.servicios, ahoraRd());
  // «¿Aceptan Senasa?»: basta el nombre de la ARS
  if (!e.servicios.length && (!e.tema || e.tema === 'reservar') && arsDe(cfg, texto)) e.tema = 'seguro';
  // Ronda 4 · Solo si las reglas se quedaron cortas. Si la IA falla, contestan las reglas como siempre
  const resto = en ? restoEn(texto) : sacarCuando(texto, ahoraRd()).resto;
  let conIa = false, aviso = '';
  if (ia && seQuedoCorta(e, texto, resto)) {
    try {
      const x = await interpretar(ia, e, texto, contexto, cfg.servicios, hoyRd());
      if (x?.alarma) return await deAlarma(x.alarma, 'ia');
      if (x) { e = x.e; conIa = true; }
    } catch (f) { aviso = f instanceof HttpError ? f.message : 'La IA no contestó.'; console.warn('[recepcion] sin IA:', resumenError(f)); }
  }
  if (!conIa) e = sinEseDia(e, texto);
  // Sin la lista en el chat, quien la pide habla con la clínica
  if (e.tema === 'espera' && !citas) e.tema = 'persona';
  // Nombró otra cosa, o el día que no puede: lo que venía de antes ya no vale
  const otro = nombraOtro(e, resto), ctx = { item: otro ? 0 : contexto.item, fecha: e.menos ? '' : contexto.fecha, turno: contexto.turno };
  const t = await porTema(cfg, e, texto, ctx, D), r = { ...t, contexto: { ...ctx, ...t.contexto } }, sabe = !!e.tema && e.tema !== 'otro_servicio';
  await anotarUso(sabe ? 'respuesta' : 'no_entendida', e.tema, texto, conIa && sabe);
  return fin(r, e.tema, { como: conIa ? 'ia' : sabe ? 'reglas' : 'nadie', entendio: e, aviso });
}

async function porTema(cfg: ConfigReserva, e: Entendido, texto: string, ctx: ContextoRecepcion, D: Dichos): Promise<R> {
  const k = cfg.clinica, de = ctx.item ? cfg.servicios.find((s) => s.id === ctx.item) : undefined;
  const uno = e.exacto || (e.claro && (e.tema === 'precio' || e.tema === 'preparacion')) ? e.servicios[0]! : e.servicios.length ? undefined : de, varios = e.servicios.length > 0 && !uno;
  const cita = uno ? D.verHoras : D.quieroCita;
  /** Nombró algo que se parece a uno o a varios: que toque el suyo. Nunca se le reserva otro estudio por parecido. */
  const cual = (intro: string): R => ({ texto: e.servicios.length === 1 ? D.encontre : intro, contacto: e.servicios.length === 1, servicios: e.servicios.slice(0, MAX_SERVICIOS).map(corto), opciones: e.servicios.length > MAX_SERVICIOS ? [D.queServicios] : [], contexto: { fecha: e.fecha || ctx.fecha, turno: e.turno || ctx.turno } });
  const busque = cfg.servicios.length > MAX_SERVICIOS ? D.busque : '';
  switch (e.tema) {
    case 'saludo': return { texto: D.saludo(k.nombre), opciones: D.inicio };
    case 'gracias': return { texto: D.gracias };
    case 'persona': return { texto: D.persona, contacto: true, llamada: true };
    case 'mi_cita': return { texto: D.miCita, contacto: true, llamada: true };
    case 'resultados': return { texto: D.resultados, contacto: true, llamada: true };
    case 'clinico': return { texto: D.clinico, opciones: [D.quieroCita], llamada: true };
    case 'seguro': return seguro(cfg, texto, cita, D);
    case 'ubicacion': return k.direccion ? { texto: D.ubicacion(k.direccion), contacto: true, opciones: [D.cualHorario, cita] } : { texto: D.sinDireccion, contacto: true };
    case 'contacto': return { texto: D.contacto(!!(k.telefono || k.whatsapp)), contacto: true, llamada: true };
    case 'horario': return { texto: await conDia(cfg, e, D), contacto: !cfg.horario.length, opciones: [cita] };
    case 'medico': return { texto: D.medico, contacto: true, llamada: true, opciones: [D.queServicios] };
    case 'servicios': return catalogo(cfg, D);
    case 'precio':
      if (varios) return cual(D.variosPrecio);
      if (!uno) return { ...catalogo(cfg, D), texto: D.cualPrecio(busque) };
      return { texto: D.precio(uno.nombre, uno.precio, uno.duracion), contacto: uno.precio <= 0, opciones: [D.quePrep, cita], contexto: { item: uno.id } };
    case 'preparacion':
      if (varios) return cual(D.variosPrep);
      if (!uno) return { ...catalogo(cfg, D), texto: D.cualPrep(busque) };
      return uno.preparacion ? { texto: D.prep(uno.nombre, uno.preparacion), opciones: [cita], contexto: { item: uno.id } }
        : { texto: D.sinPrep(uno.nombre), contacto: true, llamada: true, opciones: [cita], contexto: { item: uno.id } };
    case 'reservar':
      if (varios) return cual(D.variosReservar);
      if (!uno) return { ...catalogo(cfg, D), texto: D.cualReservar(busque, e.fecha), contexto: { fecha: e.fecha, turno: e.turno } };
      return turnos(cfg, uno, e, ctx, D);
    case 'espera': return { texto: D.espera, espera: true, llamada: true, opciones: [cita], contexto: uno ? { item: uno.id } : {} };
    case 'otro_servicio': return { ...catalogo(cfg, D), texto: D.otroServicio, contacto: true, llamada: true };
    default: return { texto: D.noSe, contacto: true, llamada: true, opciones: D.inicio.slice(0, 3) };
  }
}

function catalogo(cfg: ConfigReserva, D: Dichos): R {
  const s = cfg.servicios;
  if (!s.length) return { texto: D.catVacio, contacto: true, llamada: true };
  const grupos = [...new Set(s.map((x) => x.categoria).filter(Boolean))];
  return { texto: s.length <= MAX_SERVICIOS ? D.catTodos : D.catMuchos(s.length, grupos),
    servicios: s.slice(0, MAX_SERVICIOS).map(corto) };
}

/** La ARS que nombra: «Senasa», «Humano», con o sin «ARS» delante. */
export function arsDe(cfg: Pick<ConfigReserva, 'ars'>, texto: string) {
  const s = ` ${normalizar(texto)} `;
  return cfg.ars.find((a) => { const n = normalizar(a.nombre).replace(/^ars /, ''); return n.length > 2 && s.includes(` ${n} `); });
}

function seguro(cfg: ConfigReserva, texto: string, cita: string, D: Dichos): R {
  const dicha = arsDe(cfg, texto);
  const nota = D.notaSeguro;
  if (dicha) return { texto: D.seguroSi(dicha.nombre, nota), opciones: [cita], contacto: true };
  if (!cfg.ars.length) return { texto: D.seguroSinArs, contacto: true, llamada: true };
  const n = cfg.ars.map((a) => a.nombre);
  return { texto: D.seguroLista(n, nota), contacto: true, opciones: [cita] };
}

async function conDia(cfg: ConfigReserva, e: Entendido, D: Dichos): Promise<string> {
  const general = D.horario(cfg.horario);
  if (!cfg.horario.length || !e.fecha || e.fecha < hoyRd()) return general;
  const h = cfg.horario.find((x) => x.dia === new Date(`${e.fecha}T00:00:00Z`).getUTCDay()), d = (await semanaReserva(e.fecha, 0)).dias[0]!;
  if (!h || /laborable/.test(d.mensaje)) return D.noAtendemos(e.fecha, general);
  return D.atendemos(e.fecha, h.abre, h.cierra);
}

/** Horas libres reales del servicio: las del día pedido y, si no hay, las de los días más cercanos. */
async function turnos(cfg: ConfigReserva, s: ServicioWeb, e: Entendido, ctx: ContextoRecepcion, D: Dichos): Promise<R> {
  const OTRO = [D.otro];
  if (!cfg.disponible) return { texto: D.porTelefono(s.nombre), contacto: true, llamada: true, contexto: { item: s.id } };
  const hoy = hoyRd(), fecha = e.fecha || ctx.fecha, turno = e.turno || (e.hora || e.fecha ? '' : ctx.turno), limite = sumarDias(hoy, cfg.dias.max);
  const contexto = { item: s.id, fecha: '', turno } as const, parte = D.parte(turno);
  const libres = async (f: string) => (await horasReserva(f, s.id)).horas.filter((h) => h.libre && enTurno(h.hora, turno)).map((h) => h.hora);
  let antes = '', espera = false;
  if (fecha && fecha < hoy) antes = D.yaPaso;
  else if (fecha && fecha > limite) antes = D.hasta(limite);
  else if (fecha) {
    const h = await libres(fecha);
    if (h.length) {
      const exacta = e.hora && h.includes(e.hora);
      // Con una hora pedida, las más cercanas a ella
      const min = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3)), cerca = e.hora ? [...h].sort((x, y) => Math.abs(min(x) - min(e.hora!)) - Math.abs(min(y) - min(e.hora!))) : h;
      const horas = (exacta ? [e.hora!] : cerca.slice(0, MAX_HORAS)).sort();
      return { texto: exacta ? D.libre(fecha, e.hora!, s.nombre)
        : D.estas(fecha, parte, s.nombre, e.hora), turnos: [{ fecha, horas }], contexto: { ...contexto, fecha }, opciones: OTRO };
    }
    antes = D.sinDia(fecha, parte, s.nombre); espera = true;
  }
  // Los próximos días con turnos, desde el pedido (o el primero que se puede reservar)
  const dias: TurnosRecepcion[] = [], primero = sumarDias(hoy, cfg.dias.min);
  let desde = fecha && fecha > primero && fecha <= limite ? sumarDias(fecha, 1) : primero;
  for (let i = 0; i < 3 && dias.length < MAX_DIAS && desde <= limite; i++, desde = sumarDias(desde, 7)) {
    for (const d of (await semanaReserva(desde, s.id)).dias) {
      if (!d.libres || d.fecha === e.menos || dias.length >= MAX_DIAS) continue;
      const h = await libres(d.fecha);
      if (h.length) dias.push({ fecha: d.fecha, horas: h.slice(0, 4) });
    }
  }
  if (!dias.length) return { texto: D.sinSemanas(antes, parte), contacto: true, llamada: true, espera: true, contexto };
  return { texto: D.proximos(antes, parte, s.nombre), turnos: dias, espera, contexto, opciones: OTRO };
}

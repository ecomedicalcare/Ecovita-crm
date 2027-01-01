import type { ContextoRecepcion, ServicioWeb } from '@ecovita/shared';
import { sumarDias } from '../agenda/comun';
import { sacarCuando } from '../eco/cuando';
import { sacarFecha } from '../eco/fechas';
import { normalizar, palabrasDe, parecidas } from '../eco/texto';

/** eco-8 · Qué quiere el paciente, con reglas propias y sin gasto: no sale nada a ningún servicio. Puro: se prueba aparte. */
export type Tema = 'persona' | 'mi_cita' | 'resultados' | 'clinico' | 'seguro' | 'ubicacion' | 'preparacion' | 'precio' | 'horario' | 'medico' | 'servicios'
  | 'reservar' | 'espera' | 'otro_servicio' | 'contacto' | 'saludo' | 'gracias' | null;

/** El orden importa: gana la primera. */
const TEMAS: [Exclude<Tema, null>, RegExp][] = [
  ['espera', /\b(lista de espera|avis(e|en|a)(me|nme|rme)? .{0,20}\b(se libera|se desocupa|cancelan?|aparece|hay (una |un )?(hora|turno|cupo|espacio))|(si|cuando) se (libera|libere|desocupa|desocupe))\b/],
  ['persona', /\b((hablar|comunicar\w*|conversar) con (una |un |la |el |alguien|recepcion)|una persona|un humano|un representante|(me )?(llamen|llamenme|devuelvan la llamada)|que me llamen|eres (un )?(robot|bot|maquina|persona)|es (un )?(robot|bot))\b/],
  ['mi_cita', /\b((cambiar|mover|cancelar|anular|posponer|reprogramar|reagendar|adelantar|confirmar|suspender|cambio|cambie|cancele) (de |mi |la |una |el dia de |la hora de )*(cita|turno|reserva)|no (puedo|podre) (ir|asistir|llegar)|mi (cita|turno|reserva)|ya tengo (una )?cita|(tengo|tenia) (una )?cita|(a que hora|que dia|cuando) (es|era|sera|tengo|tiene|tenia)\b.{0,20}\bcita)\b/],
  ['resultados', /\b(resultados?|informe|mis (analisis|estudios|imagenes|placas))\b/],
  ['clinico', /\b(que (me )?(puedo )?(tomo|tomar|tomarme|hago para)|puedo tomar|(que|cual) (medicina|medicamento|pastilla)|es grave|que (tengo|tendre|sera)$|recet\w+|diagnostic\w+|me duele|tengo (mucho |un )?(dolor|fiebre|mareos?|nauseas?|vomitos?|tos|gripe)|sintomas?|fiebre|mareos?|nauseas?|vomitos?|diarrea|(presion|azucar) (alta|baja)|infeccion|picazon|hinchad\w+|que hago)\b/],
  ['seguro', /\b(seguros?|ars|aseguradoras?|cobertura|cubre|cubren|copago|diferencia|afiliad\w+)\b/],
  ['ubicacion', /\b(donde (estan|queda|quedan|se encuentran|es|esta)|direccion|ubicacion|ubicados?|como llego|como llegar|mapa|en que (calle|sector))\b/],
  ['preparacion', /\b(ayunas?|ayuno|preparacion|prepararme|me preparo|preparar|puedo (comer|beber|desayunar|tomar agua)|(que )?(debo|tengo que|hay que) llevar|que llevo|vejiga|requisitos?|indicaciones?)\b/],
  ['precio', /\b(precios?|cuanto (cuesta|vale|sale|cobran|es|cuestan)|costo|cuestan?|tarifas?|valor)\b/],
  ['medico', /\b(que (medicos?|doctor\w*|especialistas?)|cual(es)? (medicos?|doctor\w*)|con (el|la) (doctor\w*|dra?)|quien (atiende|me atiende)|especialidad\w*|doctora?|dra?)\b/],
  ['horario', /\b(horarios?|a que hora (abren|cierran|abre|cierra|atienden|trabajan)|(estan|esta) abiertos?|abren|cierran|atienden|trabajan|hasta que hora|desde que hora|feriados?)\b/],
  ['servicios', /\b((que|cuales) (servicios?|estudios?|examenes|pruebas|analisis)|que (hacen|ofrecen|realizan)|servicios que|lista de (servicios|estudios)|todos los servicios)\b/],
  ['reservar', /\b(cita|citas|agendar\w*|agenda|reservar\w*|reserva|turnos?|cupos?|espacio|disponib\w+|horas? libres?|programar|sacar)\b/],
  ['contacto', /\b(telefonos?|whatsapp|wasap|numero|correo|email|contacto|contactar\w*|llamar)\b/],
];
const SALUDO = /^(hola|buen(as|os)?( dias| tardes| noches)?|saludos|hey|que tal|como esta[sn]?|dia|tardes)( .{0,20})?$/, GRACIAS = /\b(gracias|muchas gracias|perfecto|excelente|ok|okey|listo|vale|adios|hasta luego|bye)\b/;

/** Palabras que no distinguen un servicio de otro. */
const NEUTRAS = new Set(palabrasDe('estudio examen prueba servicio cita precio horario turno reservar hora dia semana mes informacion seguro doctor direccion telefono resultado ayuno preparacion cuanto cuesta vale sale cobran costo necesito quiero quisiera deseo favor proximo hacen tienen realizan ofrecen lleva urgente'));
const MINIMO = 0.6;

/** La misma palabra, con un error de tecleo o de la misma familia («cardiólogo» y «cardiología»). */
function igual(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 5 || b.length < 5) return false;
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return parecidas(a, b) || n >= Math.max(a.length, b.length) * 0.75;
}
/** Palabras de la pregunta que pueden nombrar un servicio. */
const conPeso = (texto: string) => palabrasDe(texto).filter((p) => !NEUTRAS.has(p) && p.length > 2);
/**
 * Qué tan seguro es que habla de ese servicio. `claro`: no dijo ninguna palabra que el servicio no tenga; basta para dar el
 * precio, que siempre va con el nombre. `exacto`: además dijo lo que lo distingue («abdominal», no solo «sonografía»); basta
 * para enseñar turnos. «Sonografía renal» cuando solo hay abdominal no es ninguno de los dos: se pregunta.
 */
export function certeza(texto: string, s: ServicioWeb): { claro: boolean; exacto: boolean } {
  const q = conPeso(texto), n = palabrasDe(s.nombre), esta = (y: string) => q.some((p) => igual(p, y));
  const claro = q.every((p) => [...n, ...palabrasDe(s.categoria)].some((y) => igual(p, y)));
  return { claro, exacto: (n.length > 0 && n.every(esta)) || (claro && n.slice(1).some(esta)) };
}

/** Los servicios que nombra la pregunta, del más parecido al menos. Vacío si no nombra ninguno. */
export function serviciosDe(texto: string, servicios: readonly ServicioWeb[]): ServicioWeb[] {
  const q = conPeso(texto);
  if (!q.length) return [];
  const f = servicios.map((s) => ({ s, nombre: palabrasDe(s.nombre), grupo: palabrasDe(s.categoria) }));
  const veces = new Map<string, number>();
  for (const x of f) for (const p of new Set([...x.nombre, ...x.grupo])) veces.set(p, (veces.get(p) ?? 0) + 1);
  // Una palabra que sale en todos los servicios vale poco; una propia de uno, mucho
  const peso = (p: string) => Math.log(1 + servicios.length / (veces.get(p) ?? servicios.length));
  const con = f.map((x) => {
    let v = 0;
    for (const p of q) {
      const n = x.nombre.find((y) => igual(p, y)), g = n ? undefined : x.grupo.find((y) => igual(p, y));
      if (n) v += peso(n); else if (g) v += peso(g) * 0.7;
    }
    const completo = x.nombre.length > 0 && x.nombre.every((y) => q.some((p) => igual(p, y)));
    return { ...x, v, completo };
  }).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  if (!con.length) return [];
  const buenos = con.filter((x) => x.v >= con[0]!.v * MINIMO), completos = buenos.filter((x) => x.completo);
  if (completos.length) {
    const largo = Math.max(...completos.map((x) => x.nombre.length)), mejores = completos.filter((x) => x.nombre.length === largo);
    if (mejores.length === 1) return [mejores[0]!.s];
  }
  // «Sonografía renal» señala la renal aunque haya otras sonografías
  const primeros = buenos.filter((x) => x.v >= con[0]!.v * 0.999);
  return (primeros.length < buenos.length ? primeros : buenos).map((x) => x.s);
}

/** Palabras corrientes que acompañan a una pregunta y no nombran nada: con ellas solas no hace falta la IA. */
const CORRIENTES = new Set(palabrasDe('hola buenas buenos dias tardes noches libre libres hoy manana tarde noche temprano lunes martes miercoles jueves viernes sabado domingo otro otra algun alguna disponible agendar sacar poder puedo gracias por favor '
  + 'mismo misma vez rato monday tuesday wednesday thursday friday saturday sunday hello good free time times have there you your see when available with and are see book'));
/** «No puedo el lunes», «menos el sábado». */
export const NIEGA = /\b(no|menos|excepto|salvo|except|not|can'?t)\b/i;
const PIDE_SERVICIO = new Set<Tema>(['reservar', 'precio', 'preparacion']);
/**
 * Ronda 4 · ¿Las reglas se quedaron cortas? No hallaron el tema, o dijo de qué servicio con palabras que el catálogo no tiene
 * («la barriga»). Si entendieron, o solo falta que toque uno de varios, no se gasta IA. `resto`: la frase sin el día ni la hora.
 */
export function seQuedoCorta(e: Entendido, texto: string, resto = texto): boolean {
  if (!e.tema || e.tema === 'otro_servicio') return true;
  // «Ok, ¿y puedo ir con mi hijo de tres años?»: la palabra de cortesía no es lo que dijo
  if (e.tema === 'gracias') return palabrasDe(texto).length > 4;
  // Lo que cuenta un malestar, o va largo junto a otra cosa, puede esconder una emergencia que las reglas no conocen
  if (e.tema === 'clinico') return true;
  if (e.tema === 'resultados' || e.tema === 'persona' || e.tema === 'mi_cita') return palabrasDe(texto).length > 6;
  // «El lunes no puedo, pero el martes sí»: el día que hallaron las reglas puede ser el que no quiere
  if (e.tema === 'reservar' && e.fecha && NIEGA.test(texto)) return true;
  if (!PIDE_SERVICIO.has(e.tema) || e.exacto || (e.claro && e.tema !== 'reservar')) return false;
  const dichas = e.servicios.flatMap((s) => [...palabrasDe(s.nombre), ...palabrasDe(s.categoria)]);
  return ajenas(resto).some((p) => !dichas.some((y) => igual(p, y)));
}
const ajenas = (resto: string) => conPeso(resto).filter((p) => !CORRIENTES.has(p) && !/^\d/.test(p));
/** ¿Nombra algo que no se reconoció («la muela»)? Entonces no es el estudio del que se venía hablando, y se pregunta cuál. */
export const nombraOtro = (e: Entendido, resto: string) => e.tema === 'otro_servicio' || (PIDE_SERVICIO.has(e.tema) && !e.servicios.length && ajenas(resto).length > 0);
/** «El lunes no puedo», «cualquier día menos el lunes». */
const NO_ESE = /\b(no (puedo|podria|podre|me (sirve|conviene|queda bien)|estoy|voy a estar)|menos|excepto|salvo)\b/;
/** Sin la IA: el único día que dijo es el que no quiere. */
export const sinEseDia = (e: Entendido, texto: string): Entendido => (e.tema === 'reservar' && e.fecha && NO_ESE.test(normalizar(texto)) ? { ...e, fecha: '', menos: e.fecha } : e);

export interface Entendido {
  tema: Tema;
  servicios: ServicioWeb[];
  /** Es uno solo y está claro cuál (ver `certeza`). */
  claro: boolean;
  exacto: boolean;
  fecha: string;
  hora: string | null;
  turno: ContextoRecepcion['turno'];
  /** El día que dijo que no puede. */
  menos?: string;
}
export function entender(texto: string, servicios: readonly ServicioWeb[], ahora: string): Entendido {
  const s = normalizar(texto), hoy = ahora.slice(0, 10), c = sacarCuando(texto, ahora);
  let fecha = c.fecha ?? '';
  if (!fecha && c.vaga) { const p = sacarFecha(s, hoy).periodo; if (p) fecha = p.desde < hoy ? hoy : p.desde; }
  // «Dentro de 2 semanas», «en 3 meses»
  const en = /\b(?:en|dentro de) (un|una|\d{1,2}) (dias?|semanas?|mes|meses)\b/.exec(s);
  if (en) fecha = sumarDias(hoy, (Number(en[1]) || 1) * (en[2]!.startsWith('d') ? 1 : en[2]!.startsWith('s') ? 7 : 30));
  // «El 3 de enero» dicho en diciembre es el que viene: la fecha más cercana puede haber pasado
  if (fecha && fecha < hoy && sumarDias(fecha, 40) >= hoy && !/\b(ayer|anteayer|pasad[oa])\b/.test(s)) fecha = '';
  const turno = /\b((por|en|de) la manana|temprano|antes (de|del) (las )?(12|medio ?dia))\b/.test(s) ? 'manana' : /\b((por|en|de) la tarde|despues (de|del) (almuerzo|medio ?dia|las 12)|tarde)\b/.test(s) && !/\bbuenas tardes?\b/.test(s) ? 'tarde' : '';
  const hallados = serviciosDe(c.resto, servicios);
  let tema: Tema = TEMAS.find(([, r]) => r.test(s))?.[0] ?? null;
  // «Trabajan mañana» pregunta el horario; «quiero ir mañana», una cita
  if (!tema && (hallados.length || fecha || c.hora || turno)) tema = 'reservar';
  // «Tengo cita»: si nombra otro servicio con «quiero», es una nueva
  if (tema === 'mi_cita' && hallados.length && /\b(quiero|necesito|quisiera|deseo)\b.*\b(una|nueva|otra) cita\b/.test(s)) tema = 'reservar';
  // «¿Hacen resonancia?» y no está en el catálogo
  if (!tema && /\b(hacen|realizan|ofrecen)\b/.test(s)) tema = 'otro_servicio';
  // «Quiero una cita porque tengo fiebre»: se le busca la cita
  if (tema === 'clinico' && /\b(citas?|turnos?|agendar|reservar)\b/.test(s)) tema = 'reservar';
  if (!tema) tema = GRACIAS.test(s) ? 'gracias' : SALUDO.test(s) ? 'saludo' : null;
  return { tema, servicios: hallados, ...(hallados.length === 1 ? certeza(c.resto, hallados[0]!) : { claro: false, exacto: false }), fecha, hora: c.hora, turno };
}

/** La respuesta que escribió la clínica, si la pregunta es la misma o casi (las palabras con peso, en cualquier orden). */
export function respuestaClinica<T extends { pregunta: string }>(texto: string, lista: readonly T[]): T | null {
  const q = palabrasDe(texto);
  if (!q.length) return null;
  let mejor: T | null = null, valor = 0;
  for (const r of lista) {
    const p = palabrasDe(r.pregunta);
    if (!p.length) { if (normalizar(r.pregunta) === normalizar(texto)) return r; continue; }
    const comunes = p.filter((x) => q.some((y) => x === y || (x.length >= 5 && y.length >= 5 && parecidas(x, y)))).length;
    const v = (2 * comunes) / (p.length + q.length);
    if (v > valor) { valor = v; mejor = r; }
  }
  return valor >= 0.75 ? mejor : null;
}

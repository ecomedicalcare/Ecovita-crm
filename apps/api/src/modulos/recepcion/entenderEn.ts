import type { ContextoRecepcion, ServicioWeb } from '@ecovita/shared';
import { sumarDias } from '../agenda/comun';
import { normalizar } from '../eco/texto';
import { certeza, serviciosDe, type Entendido, type Tema } from './entender';

/**
 * Reserva en inglés (Carlos, 30-dic-2026): qué quiere el paciente cuando escribe en inglés, con reglas propias como en
 * español (sin gasto, nada sale a ningún servicio). Las alarmas se miran antes, en alarmas.ts. Puro: se prueba aparte.
 */
const TEMAS_EN: [Exclude<Tema, null>, RegExp][] = [
  ['persona', /\b((talk|speak|chat) (to|with) (a |an |the |someone|reception)|a (real )?(person|human)|a representative|call me( back)?|are you (a )?(robot|bot|machine|person))\b/],
  ['mi_cita', /\b((change|move|cancel|reschedule|postpone|confirm) (my |the |an )?(appointment|booking|reservation)|my (appointment|booking|reservation)|can ?t (make it|come|go)|cannot (make it|come))\b/],
  ['resultados', /\b(results?|report|my (tests|studies|images|scans))\b/],
  ['clinico', /\b(what (should|can) i take|which (medicine|medication|pill)|is it serious|what do i have|prescri\w+|diagnos\w+|it hurts|i have (a )?(pain|fever|cough|flu|nausea))\b/],
  ['seguro', /\b(insurance|insurer|ars|coverage|cover|covered|copay)\b/],
  ['ubicacion', /\b(where (are you|is it|is the clinic)|address|location|located|directions|how (do i|to) get there|map)\b/],
  ['preparacion', /\b(fast|fasting|preparation|prepare|can i (eat|drink)|(what )?(should|do) i (bring|need to bring)|requirements?|instructions?|full bladder)\b/],
  ['precio', /\b(prices?|how much|cost|costs|fee|fees|rate|rates)\b/],
  ['medico', /\b(which (doctor|doctors|specialist)|what doctors?|who (sees|will see|attends)|specialt\w+|dr|doctor)\b/],
  ['horario', /\b(hours|opening|open|close|closing|what time (do you|does it)|until what time|holidays?)\b/],
  ['servicios', /\b((what|which) (services|studies|tests|exams)|what do you (do|offer)|services you|list of (services|studies)|all (the )?services)\b/],
  ['espera', /\b(wait(ing)? ?list|(let me know|notify me|tell me) (if|when) .{0,30}(opens?|free|available|cancels?))\b/],
  ['reservar', /\b(appointment|appointments|book|booking|schedule|reserve|reservation|slot|slots|availability|available|free times?|see free times)\b/],
  ['contacto', /\b(phone|telephone|whatsapp|number|email|contact|call)\b/],
];
const SALUDO_EN = /^(hi|hello|hey|good (morning|afternoon|evening)|greetings)( .{0,20})?$/;
const GRACIAS_EN = /\b(thanks|thank you|perfect|great|ok|okay|bye|goodbye)\b/;
/** Palabras que no nombran un servicio (se quitan antes de buscarlo en el catálogo, que está en español). */
const RELLENO = /\b(i|want|would|like|need|an?|the|for|to|on|at|in|of|my|me|please|can|book|appointment|price|how|much|is|it|does|do|what|which|preparation|study|service|test|exam|this|that|next|tomorrow|today|morning|afternoon)\b/g;

const DIAS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** «today», «tomorrow», «monday», «next week». */
function fechaEn(s: string, hoy: string): string {
  if (/\btoday\b/.test(s)) return hoy;
  if (/\btomorrow\b/.test(s)) return sumarDias(hoy, 1);
  if (/\bnext week\b/.test(s)) return sumarDias(hoy, 7);
  const i = DIAS.findIndex((d) => new RegExp(`\\b${d}\\b`).test(s));
  if (i < 0) return '';
  const hoyDia = new Date(`${hoy}T00:00:00Z`).getUTCDay();
  return sumarDias(hoy, ((i - hoyDia + 7) % 7) || 7);
}
/** «at 3 pm», «3:30 pm», «10 am», «15:00». */
function horaEn(s: string): string | null {
  const m = /\b(\d{1,2})(?: (\d{2}))? ?(am|pm)\b/.exec(s) ?? /\bat (\d{1,2})(?: (\d{2}))?\b/.exec(s);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ?? '00';
  if (m[3] === 'pm' && h < 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  return h < 24 ? `${String(h).padStart(2, '0')}:${min}` : null;
}

/** Lo que queda al quitar lo que no nombra un servicio. */
export const restoEn = (texto: string) => normalizar(texto).replace(RELLENO, ' ').replace(/\s+/g, ' ').trim();

export function entenderEn(texto: string, servicios: readonly ServicioWeb[], ahora: string): Entendido {
  const s = normalizar(texto), hoy = ahora.slice(0, 10);
  const fecha = fechaEn(s, hoy), hora = horaEn(s);
  const turno: ContextoRecepcion['turno'] = /\b(in the )?morning\b|\bearly\b/.test(s) ? 'manana' : /\b(in the )?afternoon\b|\bevening\b/.test(s) ? 'tarde' : '';
  const resto = restoEn(texto);
  const hallados = resto ? serviciosDe(resto, servicios) : [];
  let tema: Tema = TEMAS_EN.find(([, r]) => r.test(s))?.[0] ?? null;
  if (!tema && (hallados.length || fecha || hora || turno)) tema = 'reservar';
  if (tema === 'clinico' && /\b(appointment|book|schedule)\b/.test(s)) tema = 'reservar';
  if (!tema && /\b(do you (do|offer|have))\b/.test(s)) tema = 'otro_servicio';
  if (!tema) tema = GRACIAS_EN.test(s) ? 'gracias' : SALUDO_EN.test(s) ? 'saludo' : null;
  return { tema, servicios: hallados, ...(hallados.length === 1 ? certeza(resto, hallados[0]!) : { claro: false, exacto: false }), fecha, hora, turno };
}

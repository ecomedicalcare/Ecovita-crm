import { normalizar } from '../eco/texto';

/**
 * eco-8 · Señales de alarma. Se miran ANTES que todo lo demás (P0, seguridad del paciente) y es preferible avisar de más.
 * La recepcionista no valora la gravedad ni da consejos: manda a emergencias.
 */
const CRISIS = [
  /\b(suicid\w*|quitarme la vida|matarme|me quiero morir|quiero morir(me)?|no quiero (seguir )?vivi(r|endo)|hacerme dano|cortarme las venas|(no|ya no) (le )?(veo|encuentro) sentido a (nada|la vida|vivir|esto)|la vida no (vale|tiene sentido)|no quiero seguir (asi|aqui|viva|vivo))\b/, /\bya no (aguanto|puedo)( mas)?$/,
];
const EMERGENCIA = [
  /\b(dolor|dolores|presion|opresion|punzada|punzadas|apretado|duele|ardor)\b.{0,25}\b(pecho|corazon)\b/, /\bpecho\b.{0,20}\b(duele|aprieta|oprime)\b/,
  /\b(no (puedo|puede|logra) respirar|(falta|faltando|falto|sin) (de |el |la )?(aire|respiracion)|me ahogo|se ahoga|ahogando|asfixia\w*|(dificultad|dificil|problemas?|trabajo) (para|de|al) respirar|respira(r)? (muy )?mal)\b/,
  /\b(hemorragia|sangr\w+ (mucho|muchisimo|abundante|demasiado|bastante)|(mucha|demasiada) sangre|no (para|deja) de sangrar|(vomit|bot|ech|escup|tos)\w+ sangre)\b/, /\bno (siento|sentia|siente) (la mitad|medio|un lado|una parte|el lado|(el|un) brazo|la cara|(la|una|las) piernas?)\b/,
  /\b(desmay\w*|inconsciente|no (responde|despierta|reacciona)|perdio el (conocimiento|sentido)|convuls\w*)\b/,
  /\b(infarto|derrame cerebral|derrame|embolia|isquemia|acv|(cara|boca) (torcida|virada|caida|dormida)|no (puede|puedo) (hablar|mover)|se me durmio (un|el) (lado|brazo)|paralizad\w*|paralisis)\b/,
  /\b(envenen\w*|sobredosis|intoxic\w*|(se|me) (tomo|tome|trago|trague|bebio|bebi) (cloro|veneno|pastillas|un tarro|una pila|(todas|muchas|demasiadas|un monton de|un frasco de|una caja de) (las |mis |sus )?(pastillas|medicinas?|medicamentos?)))\b/,
  /\b(accidente|atropell\w*|apunal\w*|balazo|baleado|electrocut\w*|quemadura grave)\b/,
  /\b(bebe|nino|nina|recien nacido|hijo|hija)\b.{0,40}\b(fiebre (muy )?alta|fiebre de (39|4\d)|(39|4\d) (de )?fiebre)\b/, /\bfiebre (muy )?alta\b.{0,40}\b(bebe|nino|nina|recien nacido|hijo|hija)\b/,
  /\b(embarazada|embarazo)\b.{0,40}\b(sangr\w*|no se mueve)\b/,
  /\b(es una|tengo una|hay una) (emergencia|urgencia)\b/, /\bemergencias?\b/,
];
/** Reserva en inglés (30-dic-2026): las mismas señales dichas en inglés. Se miran siempre, en cualquier idioma. */
const CRISIS_EN = [
  /\b(suicid\w*|kill myself|end my life|take my (own )?life|want to die|wanna die|don ?t want to (live|be alive)|hurt(ing)? myself|self ?harm|cut(ting)? myself)\b/,
];
const EMERGENCIA_EN = [
  /\b(chest|heart)\b.{0,25}\b(pain|pressure|tight\w*|hurts?|ache)\b/, /\b(pain|pressure|tightness)\b.{0,25}\b(chest|heart)\b/,
  /\b(can ?t breathe|cannot breathe|short(ness)? of breath|trouble breathing|difficulty breathing|choking|not breathing)\b/,
  /\b(bleeding (a lot|heavily|badly|won ?t stop)|heavy bleeding|lots of blood|vomiting blood|hemorrhage)\b/,
  /\b(fainted|passed out|unconscious|unresponsive|not waking up|seizure|convuls\w*)\b/,
  /\b(heart attack|stroke|face (is )?drooping|can ?t (speak|move)|numb(ness)? on one side|paraly\w*)\b/,
  /\b(poison\w*|overdose|swallowed (bleach|pills|poison))\b/,
  /\b(car accident|accident|hit by a car|stabbed|shot|gunshot|electrocuted|severe burn)\b/,
  /\b(baby|child|kid|newborn|son|daughter)\b.{0,40}\b(high fever|fever of (39|4\d|10[3-9]))\b/,
  /\b(pregnant)\b.{0,40}\b(bleed\w*|not moving)\b/,
  /\b(it ?s an|this is an|i have an|there is an) emergency\b/, /\bemergenc(y|ies)\b/,
];
export type Alarma = 'crisis' | 'emergencia' | null;
export function alarma(texto: string): Alarma {
  const s = normalizar(texto);
  return [...CRISIS, ...CRISIS_EN].some((r) => r.test(s)) ? 'crisis' : [...EMERGENCIA, ...EMERGENCIA_EN].some((r) => r.test(s)) ? 'emergencia' : null;
}

export const TEXTO_EMERGENCIA = 'Lo que describe puede ser una emergencia. No espere una cita: llame ahora al 911 o vaya a la emergencia más cercana.';
export const TEXTO_CRISIS = 'Siento mucho que esté pasando por esto. No tiene que enfrentarlo a solas: llame ahora al 911 si está en peligro, o a la línea Cuida tu Salud Mental para hablar con alguien. Si puede, quédese cerca de una persona de confianza.';
/** Ministerio de Salud Pública. Número comprobado el 26-dic-2026 en findahelpline.com, acento.com.do y dr1.com. */
export const LINEA_SALUD_MENTAL = { nombre: 'Cuida tu Salud Mental', numero: '809-200-1400' };
export const TEXTO_EMERGENCIA_EN = 'What you describe may be an emergency. Do not wait for an appointment: call 911 now or go to the nearest emergency room.';
export const TEXTO_CRISIS_EN = 'I am very sorry you are going through this. You do not have to face it alone: call 911 now if you are in danger, or the Cuida tu Salud Mental line to talk to someone. If you can, stay close to someone you trust.';

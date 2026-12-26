import { normalizar } from '../eco/texto';

/**
 * eco-8 · Señales de alarma. Se miran ANTES que todo lo demás (P0, seguridad del paciente) y es preferible avisar de más.
 * La recepcionista no valora la gravedad ni da consejos: manda a emergencias.
 */
const CRISIS = [
  /\b(suicid\w*|quitarme la vida|matarme|me quiero morir|quiero morir(me)?|no quiero (seguir )?vivi(r|endo)|hacerme dano|cortarme las venas)\b/,
];
const EMERGENCIA = [
  /\b(dolor|dolores|presion|opresion|punzada|punzadas|apretado|duele|ardor)\b.{0,25}\b(pecho|corazon)\b/, /\bpecho\b.{0,20}\b(duele|aprieta|oprime)\b/,
  /\b(no (puedo|puede|logra) respirar|(falta|faltando|falto|sin) (de |el |la )?(aire|respiracion)|me ahogo|se ahoga|ahogando|asfixia\w*|(dificultad|dificil|problemas?|trabajo) (para|de|al) respirar|respira(r)? (muy )?mal)\b/,
  /\b(hemorragia|sangr\w+ (mucho|muchisimo|abundante|demasiado|bastante)|(mucha|demasiada) sangre|no (para|deja) de sangrar|vomit\w+ sangre)\b/,
  /\b(desmay\w*|inconsciente|no (responde|despierta|reacciona)|perdio el (conocimiento|sentido)|convuls\w*)\b/,
  /\b(infarto|derrame cerebral|derrame|embolia|isquemia|acv|(cara|boca) (torcida|virada|caida|dormida)|no (puede|puedo) (hablar|mover)|se me durmio (un|el) (lado|brazo)|paralizad\w*|paralisis)\b/,
  /\b(envenen\w*|sobredosis|intoxic\w*|se (tomo|trago) (cloro|veneno|pastillas|un tarro|una pila))\b/,
  /\b(accidente|atropell\w*|apunal\w*|balazo|baleado|electrocut\w*|quemadura grave)\b/,
  /\b(bebe|nino|nina|recien nacido|hijo|hija)\b.{0,40}\b(fiebre (muy )?alta|fiebre de (39|4\d)|(39|4\d) (de )?fiebre)\b/, /\bfiebre (muy )?alta\b.{0,40}\b(bebe|nino|nina|recien nacido|hijo|hija)\b/,
  /\b(embarazada|embarazo)\b.{0,40}\b(sangr\w*|no se mueve)\b/,
  /\b(es una|tengo una|hay una) (emergencia|urgencia)\b/, /\bemergencias?\b/,
];
export type Alarma = 'crisis' | 'emergencia' | null;
export function alarma(texto: string): Alarma {
  const s = normalizar(texto);
  return CRISIS.some((r) => r.test(s)) ? 'crisis' : EMERGENCIA.some((r) => r.test(s)) ? 'emergencia' : null;
}

export const TEXTO_EMERGENCIA = 'Lo que describe puede ser una emergencia. No espere una cita: llame ahora al 911 o vaya a la emergencia más cercana.';
export const TEXTO_CRISIS = 'Siento mucho que esté pasando por esto. No tiene que enfrentarlo a solas: llame ahora al 911 si está en peligro, o a la línea Cuida tu Salud Mental para hablar con alguien. Si puede, quédese cerca de una persona de confianza.';
/** Ministerio de Salud Pública. Número comprobado el 26-dic-2026 en findahelpline.com, acento.com.do y dr1.com. */
export const LINEA_SALUD_MENTAL = { nombre: 'Cuida tu Salud Mental', numero: '809-200-1400' };

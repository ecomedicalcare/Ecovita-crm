import type { ConfigReserva, HorarioReserva } from '@ecovita/shared';
import { hora12 } from '../../lib/horas';

/** res-5: datos de contacto de la clínica para la reserva (puro: se prueba aparte). */
export type ClinicaReserva = ConfigReserva['clinica'];

const digitos = (t: string) => t.replace(/\D/g, '');
/** Un número de RD de 10 dígitos lleva el 1 delante para WhatsApp. */
const internacional = (t: string) => (digitos(t).length === 10 ? `1${digitos(t)}` : digitos(t));

/** Enlaces de contacto: llamar, escribir por WhatsApp y cómo llegar (vacíos si falta el dato). */
export function enlacesClinica(k: ClinicaReserva) {
  return {
    llamar: digitos(k.telefono) ? `tel:+${internacional(k.telefono)}` : '',
    whatsapp: digitos(k.whatsapp) ? `https://wa.me/${internacional(k.whatsapp)}` : '',
    mapa: k.direccion
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${k.nombre}, ${k.direccion}`)}`
      : '',
  };
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** «Hoy, lunes» + «8:00 a. m. a 5:00 p. m.», o cerrado; null si la clínica no publicó horario. */
export function horarioDeHoy(
  horario: readonly HorarioReserva[],
  hoy = new Date(),
): { dia: string; texto: string; abierto: boolean } | null {
  if (!horario.length) return null;
  const d = hoy.getDay();
  const h = horario.find((x) => x.dia === d);
  return { dia: `Hoy, ${DIAS[d]}`, texto: h ? `${hora12(h.abre)} a ${hora12(h.cierra)}` : 'Cerrado hoy', abierto: !!h };
}

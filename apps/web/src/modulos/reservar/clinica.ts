import type { ConfigReserva, HorarioReserva } from '@ecovita/shared';
import { enIngles, hora, t } from './idioma';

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

const DIAS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dia = (n: number) => (enIngles() ? DIAS_EN : DIAS_ES)[n]!;

const minutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** El próximo día (después de hoy) que atiende la clínica: «mañana» o «el lunes», con su hora de abrir. */
function proximaApertura(horario: readonly HorarioReserva[], d: number): string {
  for (let i = 1; i <= 7; i++) {
    const h = horario.find((x) => x.dia === (d + i) % 7);
    if (h)
      return i === 1
        ? t('abre mañana a las {hora}', { hora: hora(h.abre) })
        : t('abre el {dia} a las {hora}', { dia: dia((d + i) % 7), hora: hora(h.abre) });
  }
  return '';
}

/**
 * «Hoy, lunes» y el estado de ahora con la hora del equipo del paciente (en RD, la de Santo Domingo); null si la clínica
 * no publicó horario. ui-marco-1 (R3, Carlos 16-dic-2026): ya no dice «Abierto» después de la hora de cerrar.
 */
export function horarioDeHoy(
  horario: readonly HorarioReserva[],
  hoy = new Date(),
): { dia: string; texto: string; abierto: boolean } | null {
  if (!horario.length) return null;
  const d = hoy.getDay(),
    ahora = hoy.getHours() * 60 + hoy.getMinutes(),
    h = horario.find((x) => x.dia === d),
    hoyEs = t('Hoy, {dia}', { dia: dia(d) }),
    luego = proximaApertura(horario, d);
  if (h && ahora < minutos(h.abre)) return { dia: hoyEs, texto: t('Abre hoy a las {hora}', { hora: hora(h.abre) }), abierto: false };
  if (h && ahora < minutos(h.cierra))
    return { dia: hoyEs, texto: t('Abierto · {abre} a {cierra}', { abre: hora(h.abre), cierra: hora(h.cierra) }), abierto: true };
  const cerrado = t(h ? 'Cerrado ahora' : 'Cerrado hoy');
  return { dia: hoyEs, texto: luego ? `${cerrado} · ${luego}` : cerrado, abierto: false };
}

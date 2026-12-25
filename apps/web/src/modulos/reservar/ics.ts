/**
 * res-4: archivo de calendario (.ics) de la cita, para «Agregar a mi calendario». Se arma en el navegador con lo que la
 * persona acaba de elegir (nada viaja a otro servidor). La República Dominicana no cambia de hora (UTC−4 todo el año): la
 * hora local se pasa a UTC sumando 4 horas. Trae dos recordatorios: un día antes y dos horas antes.
 */
export interface CitaIcs {
  id: number;
  fecha: string; // AAAA-MM-DD
  hora: string; // HH:MM
  minutos: number;
  titulo: string;
  lugar?: string;
  descripcion?: string;
}

const RD_UTC = 4;
const dos = (n: number) => String(n).padStart(2, '0');

/** «AAAAMMDDTHHMMSSZ» en UTC a partir de la fecha y la hora locales de la clínica, más unos minutos. */
export function utcIcs(fecha: string, hora: string, mas = 0): string {
  const [a, m, d] = fecha.split('-').map(Number),
    [h = 0, mi = 0] = hora.split(':').map(Number);
  const t = new Date(Date.UTC(a!, m! - 1, d!, h + RD_UTC, mi + mas));
  return `${t.getUTCFullYear()}${dos(t.getUTCMonth() + 1)}${dos(t.getUTCDate())}T${dos(t.getUTCHours())}${dos(t.getUTCMinutes())}00Z`;
}

/** Texto seguro para el .ics: escapa \ ; , y saltos de línea (RFC 5545 §3.3.11). */
export const textoIcs = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export function crearIcs(c: CitaIcs, ahora = new Date()): string {
  const sello = `${ahora.getUTCFullYear()}${dos(ahora.getUTCMonth() + 1)}${dos(ahora.getUTCDate())}T${dos(ahora.getUTCHours())}${dos(ahora.getUTCMinutes())}${dos(ahora.getUTCSeconds())}Z`;
  const alarma = (antes: string, texto: string) => [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${textoIcs(texto)}`,
    `TRIGGER:-${antes}`,
    'END:VALARM',
  ];
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ecognia//Reserva en linea//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:cita-${c.id}@ecognia`,
    `DTSTAMP:${sello}`,
    `DTSTART:${utcIcs(c.fecha, c.hora)}`,
    `DTEND:${utcIcs(c.fecha, c.hora, Math.max(c.minutos, 15))}`,
    `SUMMARY:${textoIcs(c.titulo)}`,
    ...(c.lugar ? [`LOCATION:${textoIcs(c.lugar)}`] : []),
    ...(c.descripcion ? [`DESCRIPTION:${textoIcs(c.descripcion)}`] : []),
    ...alarma('P1D', `Mañana: ${c.titulo}`),
    ...alarma('PT2H', `En 2 horas: ${c.titulo}`),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/** Descarga el .ics (enlace temporal en memoria; no abre ventanas ni usa JS en línea). */
export function descargarIcs(c: CitaIcs, nombre: string) {
  const url = URL.createObjectURL(new Blob([crearIcs(c)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

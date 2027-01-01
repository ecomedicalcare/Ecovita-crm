/** Las fechas de una conversación, en la hora de la clínica. */
const TZ = 'America/Santo_Domingo';
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-DO', { timeZone: TZ, ...o });
const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }), HORA = f({ hour: 'numeric', minute: '2-digit' }), CORTO = f({ day: 'numeric', month: 'short' }), LARGO = f({ weekday: 'long', day: 'numeric', month: 'long' });

export const claveDia = (iso: string) => DIA.format(new Date(iso));
export const hora = (iso: string) => HORA.format(new Date(iso));
const pasados = (iso: string, ahora: number) => Math.round((Date.parse(DIA.format(ahora)) - Date.parse(claveDia(iso))) / 86_400_000);
/** «9:30 a. m.», «Ayer» o «12 dic». */
export const cuando = (iso: string, ahora = Date.now()) => { const n = pasados(iso, ahora); return n <= 0 ? hora(iso) : n === 1 ? 'Ayer' : CORTO.format(new Date(iso)); };
export const diaDe = (iso: string, ahora = Date.now()) => { const n = pasados(iso, ahora); return n === 0 ? 'Hoy' : n === -1 ? 'Mañana' : n === 1 ? 'Ayer' : LARGO.format(new Date(iso)); };
const minutosDe = (iso: string, ahora: number) => Math.max(0, Math.floor((ahora - Date.parse(iso)) / 60_000));
/** Cuánto lleva esperando: «Ahora», «12 min», «3 h», «2 días». */
export function espera(iso: string, ahora = Date.now()): string {
  const m = minutosDe(iso, ahora), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return m < 1 ? 'Ahora' : h < 1 ? `${m} min` : d < 1 ? `${h} h` : d === 1 ? '1 día' : `${d} días`;
}
export const pasado = (iso: string, limite: number, ahora = Date.now()) => minutosDe(iso, ahora) >= limite;
/** «45 s», «12 min» o «2 h 5 min», para las cifras. */
export const duracion = (seg: number) => { const m = Math.round(seg / 60), h = Math.floor(m / 60); return seg < 60 ? `${seg} s` : h < 1 ? `${m} min` : m % 60 ? `${h} h ${m % 60} min` : `${h} h`; };
/** «mié, 6 ene, 9:30 a. m.» */
const CITA = f({ weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const fechaCita = (iso: string) => CITA.format(new Date(iso));

/** Las fechas de una conversación, en la hora de la clínica. */
const TZ = 'America/Santo_Domingo';
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-DO', { timeZone: TZ, ...o });
const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }), HORA = f({ hour: 'numeric', minute: '2-digit' }), CORTO = f({ day: 'numeric', month: 'short' }), LARGO = f({ weekday: 'long', day: 'numeric', month: 'long' });

export const claveDia = (iso: string) => DIA.format(new Date(iso));
export const hora = (iso: string) => HORA.format(new Date(iso));
const pasados = (iso: string, ahora: number) => Math.round((Date.parse(DIA.format(ahora)) - Date.parse(claveDia(iso))) / 86_400_000);
/** «9:30 a. m.», «Ayer» o «12 dic». */
export const cuando = (iso: string, ahora = Date.now()) => { const n = pasados(iso, ahora); return n <= 0 ? hora(iso) : n === 1 ? 'Ayer' : CORTO.format(new Date(iso)); };
export const diaDe = (iso: string, ahora = Date.now()) => { const n = pasados(iso, ahora); return n <= 0 ? 'Hoy' : n === 1 ? 'Ayer' : LARGO.format(new Date(iso)); };

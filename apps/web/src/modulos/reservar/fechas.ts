import { localeFechas } from './idioma';
/** res-2: fechas locales del paso «Día y hora» (AAAA-MM-DD, sin zonas horarias de por medio). */
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const deIso = (f: string) => new Date(`${f}T00:00:00`);
export const sumarDias = (f: string, n: number) => {
  const d = deIso(f);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const hoyMas = (n: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(localeFechas(), o);
export const mesDe = (f: string) => fmt({ month: 'long', year: 'numeric' }).format(deIso(f));
export const diaCorto = (f: string) => fmt({ weekday: 'short' }).format(deIso(f)).replace('.', '');
export const diaLargo = (f: string) => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(deIso(f));
/** «HH:MM» más unos minutos, para «Termina a las…». */
export const masMinutos = (h: string, m: number) => {
  const [a = 0, b = 0] = h.split(':').map(Number),
    t = a * 60 + b + m;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

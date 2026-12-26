import type { HorarioReserva } from '@ecovita/shared';

/** eco-8 · Cómo se dicen los días, las horas y el horario al paciente (de usted). */
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const decirDia = (f: string) => `${DIAS[new Date(`${f}T00:00:00Z`).getUTCDay()]} ${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
export const decirHora = (h: string) => { const n = Number(h.slice(0, 2)); return `${n % 12 || 12}:${h.slice(3, 5)} ${n < 12 ? 'a. m.' : 'p. m.'}`; };
export const dinero = (n: number) => `RD$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const listar = (l: readonly string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(l.at(-1)!) ? 'e' : 'y'} ${l.at(-1)}`);

/** «Atendemos de lunes a viernes de 8:00 a. m. a 5:00 p. m. y sábado de…»: junta los días seguidos con las mismas horas. */
export function textoHorario(horario: readonly HorarioReserva[]): string {
  if (!horario.length) return 'La clínica le confirma su horario por teléfono.';
  const orden = [...horario].sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7)), grupos: { ini: number; fin: number; h: HorarioReserva }[] = [];
  for (const h of orden) {
    const u = grupos.at(-1), n = (h.dia + 6) % 7;
    if (u && u.fin === n - 1 && u.h.abre === h.abre && u.h.cierra === h.cierra) u.fin = n;
    else grupos.push({ ini: n, fin: n, h });
  }
  const dia = (n: number) => DIAS[(n + 1) % 7]!;
  const trozos = grupos.map((g) => `${g.ini === g.fin ? dia(g.ini) : g.fin === g.ini + 1 ? `${dia(g.ini)} y ${dia(g.fin)}` : `de ${dia(g.ini)} a ${dia(g.fin)}`}, de ${decirHora(g.h.abre)} a ${decirHora(g.h.cierra)}`);
  return `Atendemos ${trozos.join('; ')} Los feriados pueden cambiar.`;
}

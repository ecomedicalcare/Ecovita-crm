import { redondear2 } from '@ecovita/shared';

/**
 * Cobros por hora para «En vivo» (1-ene-2027): lo de hoy junto a la misma hora del mismo día de la semana pasada, y lo
 * cobrado aquel día hasta esta misma hora (comparar el día entero de antes con media jornada de hoy engaña).
 * `ff` viene como 'AAAA-MM-DD HH:MM:SS' en hora de Santo Domingo; `ahora` es 'HH:MM:SS'.
 */
type Mov = { ff: string; monto: number };
const hora = (ff: string) => Number(ff.slice(11, 13));

export function porHora(hoy: Mov[], antes: Mov[], ahora: string) {
  const suma = (l: Mov[], h: number) => redondear2(l.filter((m) => hora(m.ff) === h).reduce((a, m) => a + m.monto, 0));
  const hs = [...hoy, ...antes].map((m) => hora(m.ff));
  const desde = Math.min(7, ...hs), hasta = Math.max(18, ...hs);
  const horas = Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i).map((h) => ({ h, hoy: suma(hoy, h), antes: suma(antes, h) }));
  const antes_a_esta_hora = redondear2(antes.filter((m) => m.ff.slice(11) <= ahora).reduce((a, m) => a + m.monto, 0));
  return { horas, antes_a_esta_hora };
}

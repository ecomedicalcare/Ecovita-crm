import type { ContextoEco } from '@ecovita/shared';
import type { Turno } from './useEco';

/** eco-13 · De qué se viene hablando: lo que Eco preguntó o propuso en el último turno, y la cita o el paciente de los últimos tres. */
export function contextoDe(turnos: readonly Turno[]): ContextoEco | undefined {
  const u = turnos.at(-1), c: ContextoEco = {};
  if (u && !u.hecho) {
    if (u.respuesta?.pendiente) Object.assign(c, { pedido: u.respuesta.pendiente, falta: true });
    else if (u.respuesta?.propuesta) c.pedido = u.respuesta.propuesta.pedido;
  }
  for (const t of turnos.slice(-3).reverse()) {
    const p = t.respuesta?.propuesta?.pedido ?? t.respuesta?.pendiente, h = t.hecho?.contexto;
    c.cita ??= h?.cita ?? (p && 'id' in p && p.que.startsWith('cita_') ? p.id : undefined);
    c.paciente ??= h?.paciente ?? (p?.que === 'cita_crear' && p.paciente ? p.paciente : undefined);
    // Lo más reciente manda: después de mover la cita de Rosa, «agéndale» no es el paciente de antes
    if (c.cita || c.paciente) break;
  }
  return Object.values(c).some((x) => x !== undefined) ? c : undefined;
}

const SI = /^(si|si hazlo|hazlo|dale|ok|confirmo|adelante)( por favor)?$/, HAZLO = /^(si )?hazlo( por favor)?$/, NO = /^(no|no dejalo|dejalo|olvidalo|olvida eso|cancela|no lo hagas)$/;
/**
 * «Sí, hazlo» y «no» también se escriben o se dicen, y solo contestan a una propuesta que está esperando. eco-13: de viva voz hace falta
 * decir «hazlo», porque un «sí» o un «dale» puede ser para otra persona (`casi`).
 */
export function contesta(texto: string, hablado = false): 'si' | 'no' | 'casi' | null {
  // «Dale, 3:30» corrige la hora: es otra orden, no un sí
  if (/\d/.test(texto)) return null;
  const n = texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/ +/g, ' ').trim();
  return NO.test(n) ? 'no' : !SI.test(n) ? null : !hablado || HAZLO.test(n) ? 'si' : 'casi';
}

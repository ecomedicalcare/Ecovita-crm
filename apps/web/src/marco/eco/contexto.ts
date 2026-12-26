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
  }
  return Object.values(c).some((x) => x !== undefined) ? c : undefined;
}

import type { CitaAgenda, EventosAgenda } from '@ecovita/shared';
import { editarConsultas, invalidar } from '@/lib/consulta';

/**
 * LAT-018 (cap-2): respuesta inmediata en lo reversible (mover una cita, «Llegó», «En atención»): la fila cambia en
 * pantalla antes de que conteste el servidor y, si falla, vuelve a como estaba (se piden de nuevo las citas). Nunca en
 * cobros, facturas, e-CF ni lo clínico: ahí se espera la respuesta (P0).
 */
const EV = '/api/agenda/eventos';

export function parchearCita(id: number, cambios: Partial<CitaAgenda>) {
  editarConsultas<EventosAgenda>(EV, (d) => {
    const actual = d.citas.find((c) => c.id === id);
    if (!actual) return undefined;
    const c = { ...actual, ...cambios }, dia = c.fecha.slice(0, 10);
    // Si se fue a otro día que esta vista no muestra, sale de ella
    const citas = dia < d.desde || dia > d.hasta ? d.citas.filter((x) => x.id !== id) : d.citas.map((x) => (x.id === id ? c : x));
    return { ...d, citas };
  });
}

/** Vuelve a lo que dice el servidor (después de un error). */
export const revertirCitas = () => invalidar(EV);

/** Hora de Santo Domingo (UTC−4) como la escribe la API: 'AAAA-MM-DD HH:MM:SS'. */
export const ahoraRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 19).replace('T', ' ');

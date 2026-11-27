import type { Peticion } from '../acceso/registro';
import { autorInv, consumirCita } from '../inventario/consumo';
import { evaluacionDesdeCita } from './evaluacion';
import { pacsDesdeCita } from './pacs';

/**
 * ag-4 · Lo clínico de una cita realizada, en un solo lugar: salen los insumos de sus estudios, se crea su estudio en PACS
 * (si la subcategoría tiene modalidad) y su evaluación médica (si la pide). Lo usan Ventas y el POS al facturar (camino A),
 * la Agenda al «Cobrar y completar» (H2) y al completar. Cada paso es idempotente y nunca rompe la acción que lo llama.
 */
export async function realizarCita(citaId: number, pacienteId: number | null, uid: number, p: Peticion) {
  const inv = await consumirCita(citaId, await autorInv(uid), p).catch(() => null);
  const pacs = pacienteId ? await pacsDesdeCita(citaId, pacienteId, uid, p) : [];
  const evaluacion = pacienteId ? await evaluacionDesdeCita(citaId, pacienteId, uid, p) : null;
  return { inv, pacs, evaluacion };
}

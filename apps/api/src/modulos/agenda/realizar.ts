import type { Peticion } from '../acceso/registro';
import { fin13Activo, ordenesDeCita } from '../clinico/ordenes';
import { autorInv, consumirCita } from '../inventario/consumo';
import { registrarLog } from '../perfil/registro';
import { evaluacionDesdeCita } from './evaluacion';
import { pacsDesdeCita } from './pacs';

/**
 * ag-4 · Lo clínico de una cita realizada, en un solo lugar: salen los insumos de sus estudios, se crea su estudio en PACS
 * (si la subcategoría tiene modalidad) y su evaluación médica (si la pide). Lo usan Ventas y el POS al facturar (camino A),
 * la Agenda al «Cobrar y completar» (H2) y al completar. Cada paso es idempotente y nunca rompe la acción que lo llama.
 */
export async function realizarCita(citaId: number, pacienteId: number | null, uid: number, p: Peticion) {
  const inv = await consumirCita(citaId, await autorInv(uid), p).catch(() => null);
  return { inv, ...(await clinicoDeCita(citaId, pacienteId, uid, p)) };
}

/**
 * El estudio PACS y la evaluación de la cita. fin-13b (H1): con «Factura primero» activo ya no nacen de completar ni de
 * vincular el paciente, sino de la orden de su factura (o de la ARS al 100 %); aquí solo se crean las que faltaban.
 */
export async function clinicoDeCita(citaId: number, pacienteId: number | null, uid: number, p: Peticion): Promise<{ pacs: string[]; evaluacion: string | null }> {
  if (!pacienteId) return { pacs: [], evaluacion: null };
  if (!(await fin13Activo())) return { pacs: await pacsDesdeCita(citaId, pacienteId, uid, p), evaluacion: await evaluacionDesdeCita(citaId, pacienteId, uid, p) };
  try {
    const o = await ordenesDeCita(citaId, uid);
    if (o.ordenes) await registrarLog(uid, 'ordenes_desde_cita', 'agenda', `${o.ordenes} orden(es) clínica(s) de la cita #${citaId}`, p, { referencia: citaId });
    const nuevos = o.registros.filter((r) => !r.adoptado);
    return { pacs: nuevos.filter((r) => r.tipo === 'pacs').map((r) => r.codigo), evaluacion: nuevos.find((r) => r.tipo === 'evaluacion')?.codigo ?? null };
  } catch (e) {
    console.error('[fin13] órdenes de la cita', citaId, e instanceof Error ? e.message : e);
    return { pacs: [], evaluacion: null };
  }
}

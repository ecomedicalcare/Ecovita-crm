import type { Ars } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Llamadas de Seguros (ARS) · fin-9a. */
export const claveLista = '/api/seguros/lista?todas=1';
export const lista = () => api<Ars[]>(claveLista, { cache: 'no-store' });
export const guardar = (f: Partial<Ars>) => api<{ id: number; mensaje: string }>('/api/seguros/guardar', { method: 'POST', body: JSON.stringify(f) });
/** pap-5: a la papelera; con pacientes, citas o reclamos la API pide desactivarla. */
export const eliminar = (id: number, motivo: string) => api<{ ids: number[]; mensaje: string }>('/api/seguros/eliminar', { method: 'POST', body: JSON.stringify({ id, motivo }) });
/** fin-9b: el tarifario de una ARS. */
export const tarifas = (ars: number, plan = '') => api<import('@ecovita/shared').TarifaArs[]>(`/api/seguros/tarifas?ars=${ars}&plan=${encodeURIComponent(plan)}`, { cache: 'no-store' });
/** fin-9e: los planes de la ARS (con tarifa propia o de sus afiliados). */
export const planes = (ars: number) => api<string[]>(`/api/seguros/planes?ars=${ars}`, { cache: 'no-store' });
export const guardarTarifas = (ars_id: number, plan: string, t: { item_id: number; tipo: string; valor: number; requiere_autorizacion: boolean }[]) =>
  api<{ mensaje: string }>('/api/seguros/tarifas', { method: 'POST', body: JSON.stringify({ ars_id, plan, tarifas: t }) });
/** fin-9c: lotes de reclamación a la ARS. */
export const claveLotes = '/api/seguros/lotes';
export const lotes = () => api<import('@ecovita/shared').LoteArs[]>(claveLotes, { cache: 'no-store' });
export type FilaLote = { id: number; fecha: string; paciente: string; afiliado: string; autorizacion: string; estudio: string; monto: number; cita_id: number; glosa: number; glosa_motivo: string };
export const detalleLote = (p: { lote?: number | string; ars?: number; desde?: string; hasta?: string }) =>
  api<FilaLote[]>(`/api/seguros/lote_detalle?${new URLSearchParams(Object.entries(p).filter(([, v]) => v).map(([k, v]) => [k, String(v)]))}`, { cache: 'no-store' });
export const crearLote = (ars_id: number, desde: string, hasta: string) =>
  api<{ id: number; numero: string; documento_id: number; mensaje: string }>('/api/seguros/lote', { method: 'POST', body: JSON.stringify({ ars_id, desde, hasta }) });
/** fin-9d: la ARS paga el lote (lo glosado va en una nota de crédito). */
export const pagarLote = (lote_id: number | string, metodo: string, referencia: string, glosas: { reclamo_id: number; monto: number; motivo: string }[]) =>
  api<{ mensaje: string }>('/api/seguros/lote_pago', { method: 'POST', body: JSON.stringify({ lote_id, metodo, referencia, glosas }) });
/** fin-9e: antigüedad de lo que debe cada ARS y envío del lote por correo (factura en PDF + relación). */
export type TramoArs = { ars_id: number; ars: string; por_reclamar: number; reclamado: number; t0: number; t30: number; t60: number; t90: number; total: number };
export const claveAntiguedad = '/api/seguros/antiguedad';
export const antiguedad = () => api<TramoArs[]>(claveAntiguedad, { cache: 'no-store' });
export const enviarLote = (lote_id: number | string, destino: string, pdf: string | null) =>
  api<{ mensaje: string }>('/api/seguros/lote_envio', { method: 'POST', body: JSON.stringify({ lote_id, destino, pdf }) });

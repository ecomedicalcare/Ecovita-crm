import type { Ars } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Llamadas de Seguros (ARS) · fin-9a. */
export const claveLista = '/api/seguros/lista?todas=1';
export const lista = () => api<Ars[]>(claveLista, { cache: 'no-store' });
export const guardar = (f: Partial<Ars>) => api<{ id: number; mensaje: string }>('/api/seguros/guardar', { method: 'POST', body: JSON.stringify(f) });
/** fin-9b: el tarifario de una ARS. */
export const claveTarifas = (ars: number) => `/api/seguros/tarifas?ars=${ars}`;
export const tarifas = (ars: number) => api<import('@ecovita/shared').TarifaArs[]>(claveTarifas(ars), { cache: 'no-store' });
export const guardarTarifas = (ars_id: number, t: { item_id: number; tipo: string; valor: number; requiere_autorizacion: boolean }[]) =>
  api<{ mensaje: string }>('/api/seguros/tarifas', { method: 'POST', body: JSON.stringify({ ars_id, tarifas: t }) });
/** fin-9c: lotes de reclamación a la ARS. */
export const claveLotes = '/api/seguros/lotes';
export const lotes = () => api<import('@ecovita/shared').LoteArs[]>(claveLotes, { cache: 'no-store' });
export type FilaLote = { id: number; fecha: string; paciente: string; afiliado: string; autorizacion: string; estudio: string; monto: number; cita_id: number; glosa: number; glosa_motivo: string };
export const detalleLote = (p: { lote?: number; ars?: number; desde?: string; hasta?: string }) =>
  api<FilaLote[]>(`/api/seguros/lote_detalle?${new URLSearchParams(Object.entries(p).filter(([, v]) => v).map(([k, v]) => [k, String(v)]))}`, { cache: 'no-store' });
export const crearLote = (ars_id: number, desde: string, hasta: string) =>
  api<{ id: number; numero: string; documento_id: number; mensaje: string }>('/api/seguros/lote', { method: 'POST', body: JSON.stringify({ ars_id, desde, hasta }) });
/** fin-9d: la ARS paga el lote (lo glosado va en una nota de crédito). */
export const pagarLote = (lote_id: number, metodo: string, referencia: string, glosas: { reclamo_id: number; monto: number; motivo: string }[]) =>
  api<{ mensaje: string }>('/api/seguros/lote_pago', { method: 'POST', body: JSON.stringify({ lote_id, metodo, referencia, glosas }) });

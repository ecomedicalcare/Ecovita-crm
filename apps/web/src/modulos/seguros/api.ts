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

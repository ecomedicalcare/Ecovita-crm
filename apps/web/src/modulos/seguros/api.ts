import type { Ars } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Llamadas de Seguros (ARS) · fin-9a. */
export const claveLista = '/api/seguros/lista?todas=1';
export const lista = () => api<Ars[]>(claveLista, { cache: 'no-store' });
export const guardar = (f: Partial<Ars>) => api<{ id: number; mensaje: string }>('/api/seguros/guardar', { method: 'POST', body: JSON.stringify(f) });

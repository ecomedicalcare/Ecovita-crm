import type { PaginaContactos, VistaContactos } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Llamadas de Maestros › Contactos (fin-3). */
export const claveLista = (vista: VistaContactos, q: string, p: number) => {
  const s = new URLSearchParams({ vista, ...(q ? { q } : {}), ...(p > 1 ? { p: String(p) } : {}) });
  return `/api/contactos/lista?${s}`;
};
export const lista = (k: string) => api<PaginaContactos>(k, { cache: 'no-store' });
const post = <T,>(a: string, b: unknown) => api<T>(`/api/contactos/${a}`, { method: 'POST', body: JSON.stringify(b) });
export const guardar = (f: Record<string, unknown>) => post<{ mensaje: string; id: number }>('guardar', f);
export const accion = (id: number, accion: 'activar' | 'desactivar' | 'eliminar') => post<{ mensaje: string }>('accion', { id, accion });
export const importarEmpresas = () => post<{ mensaje: string }>('importar_empresas', {});

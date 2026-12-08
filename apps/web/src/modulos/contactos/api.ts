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
/** fin-13f · Aprobar o quitar el crédito (pide «Aprobar crédito a clientes»; queda en la bitácora). */
export const credito = (id: number, aprobado: boolean, limite: number, motivo: string) => post<{ mensaje: string }>('credito', { id, aprobado, limite, motivo });
export const claveEstado = (id: number, desde: string, hasta: string) => `/api/contactos/estado?id=${id}&desde=${desde}&hasta=${hasta}`;
export const estado = (k: string) => api<import('@ecovita/shared').EstadoCuenta>(k, { cache: 'no-store' });
export async function bajarEstadoCsv(id: number, desde: string, hasta: string) {
  const { apiBlob } = await import('@/lib/api');
  const b = await apiBlob(`/api/contactos/estado_csv?id=${id}&desde=${desde}&hasta=${hasta}`), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `estado-cuenta-${id}-${hasta}.csv`; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

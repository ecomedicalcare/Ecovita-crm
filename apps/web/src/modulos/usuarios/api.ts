import type { AccionUsuario, ListaUsuarios, NuevoUsuario, RespuestaAlta, RespuestaPerfil } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Llamadas de Gestión de usuarios (/api/usuarios…, solo superadministrador). */
export interface FiltrosLista {
  q: string;
  rol: string;
  estado: string;
}
const qs = (o: Record<string, string>) => new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v))).toString();

/** Clave de la lista en la caché (lib/consulta.ts) = su URL. */
export const claveLista = (f: FiltrosLista) => `/api/usuarios?${qs({ ...f })}`;
export const FILTROS_INICIO: FiltrosLista = { q: '', rol: '', estado: '' };
export const listar = (f: FiltrosLista, signal?: AbortSignal) => api<ListaUsuarios>(claveLista(f), { signal });
export const crear = (d: NuevoUsuario) => api<RespuestaAlta>('/api/usuarios', { method: 'POST', body: JSON.stringify(d) });
export const guardar = (id: number, d: { nombre: string; email: string; telefono: string; rol: string }) =>
  api<RespuestaPerfil>(`/api/usuarios/${id}`, { method: 'PUT', body: JSON.stringify(d) });
export const accion = (id: number, a: AccionUsuario) => api<RespuestaPerfil>(`/api/usuarios/${id}/acciones`, { method: 'POST', body: JSON.stringify(a) });
export const disponible = (campo: 'username' | 'email', valor: string, id = 0) =>
  api<{ disponible: boolean }>(`/api/usuarios/disponible?${qs({ campo, valor, id: String(id) })}`);
export const generarPassword = () => api<{ password: string }>('/api/usuarios/generar-password').then((r) => r.password);

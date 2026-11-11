import type { AccionUsuario, DatosPerfil, PermisosResumen, RespuestaPerfil } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Llamadas del perfil de otra persona (superadministrador): /api/usuarios/:id… */
export const baseUsuario = (id: number) => `/api/usuarios/${id}`;

export const leerUsuario = (id: number, signal?: AbortSignal) => api<DatosPerfil>(baseUsuario(id), { signal });
export const guardarUsuario = (id: number, d: { nombre: string; email: string; telefono: string; rol: string }) =>
  api<RespuestaPerfil>(baseUsuario(id), { method: 'PUT', body: JSON.stringify(d) });
export const accionUsuario = (id: number, a: AccionUsuario) =>
  api<RespuestaPerfil>(`${baseUsuario(id)}/acciones`, { method: 'POST', body: JSON.stringify(a) });
export const leerPermisos = (id: number, signal?: AbortSignal) => api<PermisosResumen>(`${baseUsuario(id)}/permisos`, { signal });

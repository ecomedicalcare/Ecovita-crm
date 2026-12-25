import type { AccionUsuario, PanelesPorRol, PanelUsuarioDash, PanelUsuarioEntrada, PerfilDash, ListaUsuarios, NuevoUsuario, PermisosResumen, PlantillasRoles, RespuestaAlta, RespuestaPerfil, RespuestaPlantilla, TarjetaPanel } from '@ecovita/shared';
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

// usuarios-2: permisos de una persona y plantillas de cada rol
export const clavePermisos = (id: number) => `/api/usuarios/${id}/permisos`;
export const leerPermisos = (id: number) => api<PermisosResumen>(clavePermisos(id));
export const guardarPermisos = (id: number, valores: Record<string, number>) =>
  api<RespuestaPerfil>(clavePermisos(id), { method: 'PUT', body: JSON.stringify({ valores }) });
export const CLAVE_PLANTILLAS = '/api/usuarios/plantillas';
export const leerPlantillas = () => api<PlantillasRoles>(CLAVE_PLANTILLAS);
export const guardarPlantilla = (rol: string, valores: Record<string, number>, aplicarATodos: boolean) =>
  api<RespuestaPlantilla>(CLAVE_PLANTILLAS, { method: 'POST', body: JSON.stringify({ accion: 'guardar', rol, valores, aplicarATodos }) });
export const restaurarPlantilla = (rol: string) => api<RespuestaPlantilla>(CLAVE_PLANTILLAS, { method: 'POST', body: JSON.stringify({ accion: 'restaurar', rol }) });

// usuarios-3: solicitudes de acceso y mover a la papelera (la papelera en sí es el módulo general Papelera)
export const FILTROS_SOLICITUDES: FiltrosLista & { vista: string } = { q: '', rol: '', estado: '', vista: 'solicitudes' };
export const solicitud = (id: number, d: { accion: 'aprobar'; rol: string } | { accion: 'rechazar'; avisar: boolean }) =>
  api<RespuestaPerfil>(`/api/usuarios/${id}/solicitud`, { method: 'POST', body: JSON.stringify(d) });
export const moverPapelera = (id: number, motivo: string) => api<RespuestaPerfil>(`/api/usuarios/${id}/papelera`, { method: 'POST', body: JSON.stringify({ motivo }) });
/** Gestionar usuario › «Panel principal» (dash-5) y «Paneles por perfil» (con-6). */
export const clavePanel = (id: number) => `/api/usuarios/${id}/panel`;
export const panel = (id: number) => api<PanelUsuarioDash>(clavePanel(id), { cache: 'no-store' });
export const guardarPanel = (id: number, d: PanelUsuarioEntrada) => api<PanelUsuarioDash>(clavePanel(id), { method: 'PUT', body: JSON.stringify(d) });
export const CLAVE_PANELES = '/api/usuarios/paneles';
export const leerPaneles = () => api<PanelesPorRol>(CLAVE_PANELES, { cache: 'no-store' });
export const guardarPaneles = (perfil: PerfilDash, otorgadas: TarjetaPanel[] | null) =>
  api<PanelesPorRol>(CLAVE_PANELES, { method: 'PUT', body: JSON.stringify({ perfil, otorgadas }) });

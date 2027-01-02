import type { PublicKeyCredentialCreationOptionsJSON } from '@simplewebauthn/browser';
import type { ActividadPerfil, LlaveAcceso, DatosPerfil, DatosPerfilEntrada, HistorialPerfil, Inicio2fa, RespuestaPerfil, SeguridadExtra } from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';

/** Llamadas de Mi perfil (/api/perfil…). */
export const leerPerfil = (signal?: AbortSignal) => api<DatosPerfil>('/api/perfil', { signal });

const enviar = (ruta: string, metodo: string, cuerpo: unknown) => api<RespuestaPerfil>(ruta, { method: metodo, body: JSON.stringify(cuerpo) });

export const guardarDatos = (d: DatosPerfilEntrada) => enviar('/api/perfil', 'PUT', d);
export const cambiarPassword = (actual: string, nueva: string, confirmar: string) => enviar('/api/perfil/password', 'POST', { actual, nueva, confirmar });

export const iniciar2fa = () => api<Inicio2fa | { success: false; error: string }>('/api/perfil/2fa', { method: 'POST', body: JSON.stringify({ accion: 'iniciar' }) });
export const confirmar2fa = (token: string, codigo: string) => enviar('/api/perfil/2fa', 'POST', { accion: 'confirmar', token, codigo });
export const verificar2fa = (codigo: string) => enviar('/api/perfil/2fa', 'POST', { accion: 'verificar', codigo });
export const desactivar2fa = (password: string, codigo: string) => enviar('/api/perfil/2fa', 'POST', { accion: 'desactivar', password, codigo });
export const regenerarCodigos = (password: string, codigo: string) => enviar('/api/perfil/2fa', 'POST', { accion: 'codigos', password, codigo });

// perfil-2

export const leerSeguridad = (signal?: AbortSignal, base = '/api/perfil') => api<SeguridadExtra>(`${base}/seguridad`, { signal });
export const cerrarOtrasSesiones = () => enviar('/api/perfil/sesiones', 'POST', { accion: 'cerrar_otras' });
export const cerrarSesion = (id: string) => enviar('/api/perfil/sesiones', 'POST', { accion: 'cerrar', id });
export const renombrarSesion = (id: string, nombre: string) => enviar('/api/perfil/sesiones', 'POST', { accion: 'renombrar', id, nombre });
export const olvidarDispositivo = (id?: number) => enviar('/api/perfil/dispositivos', 'POST', { id: id ?? null });
export const leerActividad = (base: string, signal?: AbortSignal) => api<ActividadPerfil>(`${base}/actividad`, { signal });

export interface Filtros {
  modulo: string;
  desde: string;
  hasta: string;
}
const consulta = (f: Filtros, extra: Record<string, string> = {}) =>
  new URLSearchParams(Object.fromEntries(Object.entries({ ...f, ...extra }).filter(([, v]) => v))).toString();
export const leerHistorial = (base: string, f: Filtros, signal?: AbortSignal) => api<HistorialPerfil>(`${base}/historial?${consulta(f)}`, { signal });
export const exportarHistorial = (base: string, f: Filtros, formato: 'csv' | 'xls') =>
  descargarArchivo(`${base}/historial?${consulta(f, { exportar: formato })}`, `actividad.${formato}`);

// acc-1 · Llaves de acceso (passkeys)
export const leerLlaves = (signal?: AbortSignal) => api<{ llaves: LlaveAcceso[] }>('/api/perfil/llaves', { signal });
export const opcionesLlave = (password: string) =>
  api<{ success: true; opciones: PublicKeyCredentialCreationOptionsJSON; reto: string } | { success: false; error: string; ir?: string }>('/api/perfil/llaves', {
    method: 'POST',
    body: JSON.stringify({ accion: 'opciones', password }),
  });
export const registrarLlave = (reto: string, respuesta: unknown, nombre: string) => enviar('/api/perfil/llaves', 'POST', { accion: 'registrar', reto, respuesta, nombre });
export const renombrarLlave = (id: number, nombre: string) => enviar('/api/perfil/llaves', 'POST', { accion: 'renombrar', id, nombre });
export const quitarLlave = (id: number) => enviar('/api/perfil/llaves', 'POST', { accion: 'quitar', id });

// acc-2/acc-3 · Vincular o desvincular Google y Microsoft (piden la contraseña)
export type ProveedorExterno = 'google' | 'microsoft';
export const vincularExterno = (proveedor: ProveedorExterno, password: string) =>
  api<(RespuestaPerfil & { url?: string })>('/api/perfil/externo', { method: 'POST', body: JSON.stringify({ accion: 'vincular', proveedor, password }) });
export const desvincularExterno = (proveedor: ProveedorExterno, password: string) => enviar('/api/perfil/externo', 'POST', { accion: 'desvincular', proveedor, password });

import type { DatosPerfil, DatosPerfilEntrada, Inicio2fa, RespuestaPerfil } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Llamadas de Mi perfil (/api/perfil…). */
export const leerPerfil = (signal?: AbortSignal) => api<DatosPerfil>('/api/perfil', { signal });

const enviar = (ruta: string, metodo: string, cuerpo: unknown) => api<RespuestaPerfil>(ruta, { method: metodo, body: JSON.stringify(cuerpo) });

export const guardarDatos = (d: DatosPerfilEntrada) => enviar('/api/perfil', 'PUT', d);
export const cambiarPassword = (actual: string, nueva: string, confirmar: string) => enviar('/api/perfil/password', 'POST', { actual, nueva, confirmar });
export const desvincularGoogle = (password: string) => enviar('/api/perfil/google', 'POST', { password });

export const iniciar2fa = () => api<Inicio2fa | { success: false; error: string }>('/api/perfil/2fa', { method: 'POST', body: JSON.stringify({ accion: 'iniciar' }) });
export const confirmar2fa = (token: string, codigo: string) => enviar('/api/perfil/2fa', 'POST', { accion: 'confirmar', token, codigo });
export const desactivar2fa = (password: string) => enviar('/api/perfil/2fa', 'POST', { accion: 'desactivar', password });
export const regenerarCodigos = (password: string) => enviar('/api/perfil/2fa', 'POST', { accion: 'codigos', password });

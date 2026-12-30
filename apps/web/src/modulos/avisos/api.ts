import type { AjustesAviso, EquipoAvisos, MisAvisos, SuscripcionAviso } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Avisos al celular (av-1): los míos (Perfil › Avisos) y los del equipo (Configuración › Notificaciones). */
export const CLAVE_MIOS = '/api/avisos/mios';
export const CLAVE_EQUIPO = '/api/avisos/equipo';
export const CLAVE_AJUSTES = '/api/avisos/ajustes';

export const leerMios = (signal?: AbortSignal) => api<MisAvisos>(CLAVE_MIOS, { signal });
export const leerEquipo = (signal?: AbortSignal) => api<EquipoAvisos>(CLAVE_EQUIPO, { signal });

const enviar = async <T,>(accion: string, cuerpo: unknown) => {
  const r = await api<T>(`/api/avisos/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/avisos/');
  return r;
};

export const guardarMios = (suscripciones: SuscripcionAviso[]) => enviar<{ ok: boolean }>('guardar_mios', { suscripciones });
export const probarAviso = () => api<{ ok: boolean; error?: string; por?: string[] }>('/api/avisos/prueba', { method: 'POST', body: '{}' });
export const cierreDePrueba = () => api<{ ok: boolean; error?: string }>('/api/avisos/cierre_prueba', { method: 'POST', body: '{}' });
export const guardarPerfil = (p: { id?: number; nombre: string; suscripciones: SuscripcionAviso[] }) => enviar<{ ok: boolean; id: number }>('perfil_guardar', p);
export const eliminarPerfil = (id: number) => enviar<{ ok: boolean }>('perfil_eliminar', { id });
export const asignarPerfil = (usuario_id: number, perfil_id: number) => enviar<{ ok: boolean; omitidos: string[] }>('asignar', { usuario_id, perfil_id });

export const leerAjustes = (signal?: AbortSignal) => api<AjustesAviso>(CLAVE_AJUSTES, { signal });
export const guardarAjustes = (a: AjustesAviso) => enviar<{ ok: boolean; ajustes: AjustesAviso }>('ajustes_guardar', a);

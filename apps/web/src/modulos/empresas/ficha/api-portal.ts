import type { DatosPortalUsuario, FilaNomina, NominaRecibida, PortalUsuario } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas del portal de la empresa desde su ficha (empresas-7): cuentas de RR. HH. y nóminas recibidas. */
const B = (id: number) => `/api/empresas/${id}/portal/`;
export const claveCuentas = (id: number) => `${B(id)}cuentas`;
export const cuentas = (id: number) => api<PortalUsuario[]>(claveCuentas(id));
export const claveRecibidas = (id: number) => `${B(id)}recibidas`;
export const recibidas = (id: number) => api<NominaRecibida[]>(claveRecibidas(id));
export const filasRecibida = (id: number, n: number) => api<{ id: number; archivo: string; filas: FilaNomina[] }>(`${B(id)}recibida?n=${n}`);

const post = async <T>(id: number, accion: string, cuerpo: unknown) => {
  const r = await api<T>(`${B(id)}${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar(B(id));
  return r;
};
export const agregarCuenta = (id: number, d: DatosPortalUsuario) => post<{ mensaje: string; enviado: boolean }>(id, 'agregar', d);
export const accionCuenta = (id: number, accion: 'enlace' | 'activar' | 'desactivar' | 'quitar', cuenta: number) =>
  post<{ mensaje?: string }>(id, accion, { cuenta });
export const descartarRecibida = (id: number, nomina: number) => post<{ ok: true }>(id, 'descartar', { nomina });

import type { DatosCotizar, DatosTarifa, FinanzasEmpresa } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas del tarifario y las cotizaciones de una empresa (empresas-5). Las escrituras refrescan la ficha y Ventas. */
const B = (id: number) => `/api/empresas/${id}/finanzas/`;
export const claveFinanzas = (id: number) => `${B(id)}ver`;
export const finanzas = (id: number) => api<FinanzasEmpresa>(claveFinanzas(id));

const post = async <T>(id: number, accion: string, cuerpo: unknown) => {
  const r = await api<T>(`${B(id)}${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar(B(id)); if (accion === 'cotizar') invalidar('/api/ventas/');
  return r;
};
export const guardarTarifa = (id: number, tarifa: number, d: DatosTarifa) => post<{ msg: string }>(id, 'tarifa', { id: tarifa, ...d });
export const quitarTarifa = (id: number, tarifa: number) => post<{ msg: string }>(id, 'quitar_tarifa', { id: tarifa });
export const cotizar = (id: number, d: DatosCotizar) => post<{ id: number; msg: string }>(id, 'cotizar', d);
/** Enlace público de la cotización (validar y aceptar). */
export const enlaceCotizacion = (token: string) => `${location.origin}/validar/factura?token=${token}`;

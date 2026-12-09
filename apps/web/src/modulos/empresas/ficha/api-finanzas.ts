import type { DatosCotizar, DatosFacturar, DatosRecordatorio, DatosTarifa, FinanzasEmpresa, PendienteFacturar } from '@ecovita/shared';
import { api, apiBlob } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas del tarifario, cotizaciones y facturas de una empresa (empresas-5 y 6). Las escrituras refrescan la ficha y Ventas. */
const B = (id: number) => `/api/empresas/${id}/finanzas/`;
export const claveFinanzas = (id: number) => `${B(id)}ver`;
export const finanzas = (id: number) => api<FinanzasEmpresa>(claveFinanzas(id));

const post = async <T>(id: number, accion: string, cuerpo: unknown) => {
  const r = await api<T>(`${B(id)}${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar(B(id)); if (accion === 'cotizar' || accion === 'facturar') invalidar('/api/ventas/');
  return r;
};
export const guardarTarifa = (id: number, tarifa: number, d: DatosTarifa) => post<{ msg: string }>(id, 'tarifa', { id: tarifa, ...d });
export const quitarTarifa = (id: number, tarifa: number) => post<{ msg: string }>(id, 'quitar_tarifa', { id: tarifa });
export const cotizar = (id: number, d: DatosCotizar) => post<{ id: number; msg: string }>(id, 'cotizar', d);
/** Enlace público de la cotización (validar y aceptar). */
export const enlaceCotizacion = (token: string) => `${location.origin}/validar/factura?token=${token}`;
export const clavePendientes = (id: number) => `${B(id)}pendientes`;
export const pendientes = (id: number) => api<{ filas: PendienteFacturar[] }>(clavePendientes(id), { cache: 'no-store' });
export const facturar = (id: number, d: DatosFacturar) => post<{ id: number; msg: string }>(id, 'facturar', d);
export const recordar = (id: number, d: DatosRecordatorio) => post<{ msg: string }>(id, 'recordatorio', d);
/** Anexo por empleado de una factura (CSV); la descarga queda en la bitácora. */
export async function bajarAnexo(id: number, factura: number, nombre: string) {
  const b = await apiBlob(`${B(id)}anexo?factura=${factura}`), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `anexo-${nombre.replace(/[^\w-]/g, '') || factura}.csv`; a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

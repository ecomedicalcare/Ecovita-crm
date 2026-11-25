import type { GxClasificacion, GxLectura, GxRegla, GxResumen } from '@ecovita/shared';
import { api, apiBlob } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de Gasto Express (fin-7b2). */
export const CLAVE = '/api/gasto-express/resumen';
export const resumen = () => api<GxResumen>(CLAVE, { cache: 'no-store' });
export const reglas = () => api<{ reglas: GxRegla[] }>('/api/gasto-express/reglas', { cache: 'no-store' });
const post = <T,>(a: string, b: unknown) => api<T>(`/api/gasto-express/${a}`, { method: 'POST', body: JSON.stringify(b) });
export function leer(archivo: Blob, nombre: string, senal?: AbortSignal) {
  const fd = new FormData();
  fd.append('archivo', archivo, nombre);
  return api<GxLectura>('/api/gasto-express/leer', { method: 'POST', body: fd, signal: senal });
}
export const interpretar = (texto: string, modo: 'voz' | 'texto' | 'ocr', token: string | null = null) => post<GxLectura>('interpretar', { texto, modo, token });
export const clasificar = (proveedor: string, rnc: string, texto: string) => post<{ clasificacion: GxClasificacion }>('clasificar', { proveedor, rnc, texto });
export const descartar = (token: string) => post<{ ok: true }>('descartar', { token }).catch(() => undefined);
export async function guardar(f: Record<string, unknown>) {
  const r = await post<{ id: number; numero: string; mensaje: string }>('guardar', f);
  invalidar('/api/gasto-express'); invalidar('/api/tesoreria');
  return r;
}
export const reglaGuardar = async (palabra: string, concepto_id: number) => { const r = await post<{ mensaje: string }>('regla_guardar', { palabra, concepto_id }); invalidar('/api/gasto-express/reglas'); return r; };
export const reglaBorrar = async (id: number) => { const r = await post<{ mensaje: string }>('regla_borrar', { id }); invalidar('/api/gasto-express/reglas'); return r; };
/** Comprobante privado del gasto: se pide con sesión y se abre como blob (nunca una URL pública). */
export async function verComprobante(id: number) {
  const w = window.open('', '_blank');
  try { const u = URL.createObjectURL(await apiBlob(`/api/gasto-express/comprobante?id=${id}`)); if (w) w.location.href = u; else window.open(u, '_blank', 'noopener'); window.setTimeout(() => URL.revokeObjectURL(u), 60_000); }
  catch (e) { w?.close(); throw e; }
}
export const dinero = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

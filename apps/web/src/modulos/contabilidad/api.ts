import type { AlertaCtb, CeldaPulso, AsientoDetCtb, CatalogoCtb, CuentaCtb, ItemCatalogo, MayorCtb, PaginaAsientos, ResumenCtb } from '@ecovita/shared';
import { api, apiBlob } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de Contabilidad (fin-8a). */
export const pulso = () => api<CeldaPulso[]>('/api/contabilidad/pulso', { cache: 'no-store' });
export const resumen = () => api<ResumenCtb>('/api/contabilidad/resumen', { cache: 'no-store' });
export const alertas = () => api<AlertaCtb[]>('/api/contabilidad/alertas', { cache: 'no-store' });
export const cuentas = () => api<{ items: CuentaCtb[] }>('/api/contabilidad/cuentas', { cache: 'no-store' });
export const claveAsientos = (f: Record<string, string>) => `/api/contabilidad/asientos?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}`;
export const asientos = (k: string) => api<PaginaAsientos>(k, { cache: 'no-store' });
/** fin-14c: `id` es el id público (UUID) del asiento; el número solo en la transición. */
export const asiento = (id: number | string) => api<AsientoDetCtb>(`/api/contabilidad/asiento?id=${id}`, { cache: 'no-store' });
export const claveMayor = (cuenta: number, desde: string, hasta: string) => `/api/contabilidad/mayor?cuenta=${cuenta}&desde=${desde}&hasta=${hasta}`;
export const mayor = (k: string) => api<MayorCtb>(k, { cache: 'no-store' });
export const catalogo = (c: CatalogoCtb) => api<{ items: ItemCatalogo[] }>(`/api/contabilidad/catalogo?cat=${c}`, { cache: 'no-store' });
const post = async (a: string, b: unknown) => { const r = await api<{ mensaje: string; id?: number; numero?: string }>(`/api/contabilidad/${a}`, { method: 'POST', body: JSON.stringify(b) }); invalidar('/api/contabilidad'); return r; };
export const guardarCuenta = (f: Record<string, unknown>) => post('cuenta', f);
export const accionCuenta = (id: number, accion: string) => post('cuenta_accion', { id, accion });
export const catalogoBase = () => post('catalogo_base', {});
export const descartarAlerta = (clave: string) => post('alerta_descartar', { clave });
export const contabilizarVentas = () => post('ventas_contabilizar', {});
export const guardarAsiento = (f: Record<string, unknown>) => post('asiento', f);
export const accionAsiento = (id: number | string, accion: string, motivo = '') => post('asiento_accion', { id, accion, motivo });
export const guardarCatalogo = (f: Record<string, unknown>) => post('catalogo', f);
export const accionCatalogo = (catalogo: CatalogoCtb, id: number, accion: string) => post('catalogo_accion', { catalogo, id, accion });
export async function bajarMayor(cuenta: number, desde: string, hasta: string) {
  const b = await apiBlob(`/api/contabilidad/mayor_csv?cuenta=${cuenta}&desde=${desde}&hasta=${hasta}`), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `mayor-${cuenta}-${hasta}.csv`; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
export const dinero = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });
export const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

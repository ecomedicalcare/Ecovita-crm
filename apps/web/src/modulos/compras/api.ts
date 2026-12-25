import type { FacturaCompra, PaginaCompras, PagoCompra, Reporte606, VistaCompras } from '@ecovita/shared';
import { api, apiBlob } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de Compras (fin-7c1). */
export interface CatalogoCompras {
  proveedores: { id: number; nombre: string; rnc: string; dias_credito: number }[]; conceptos: { id: number; nombre: string }[];
  cuentas: { id: number; codigo: string; nombre: string }[]; centros: { id: number; nombre: string }[]; diarios: { id: number; nombre: string; codigo: string }[];
  origenes: { valor: string; nombre: string; saldo: number }[]; retenciones: { tipo: string; nombre: string; tasa: number }[];
  itbis: { nombre: string; tasa: number; pred: boolean }[]; pred: { itbis_costo: boolean; tipo_bienes: string; dias_credito: number };
}
export const claveLista = (v: VistaCompras, q: string, p: number) => `/api/compras/lista?${new URLSearchParams({ vista: v, ...(q ? { q } : {}), ...(p > 1 ? { p: String(p) } : {}) })}`;
export const lista = (k: string) => api<PaginaCompras>(k, { cache: 'no-store' });
/** fin-14c: `id` es el id público (UUID) de la factura del proveedor. */
export const ver = (id: number | string) => api<{ factura: FacturaCompra; pagos: PagoCompra[] }>(`/api/compras/ver?id=${id}`, { cache: 'no-store' });
export const catalogo = () => api<CatalogoCompras>('/api/compras/catalogo');
export const r606 = (periodo: string) => api<Reporte606>(`/api/compras/r606?periodo=${periodo}`, { cache: 'no-store' });
const post = async (a: string, b: unknown) => { const r = await api<{ mensaje: string; id?: number; numero?: string }>(`/api/compras/${a}`, { method: 'POST', body: JSON.stringify(b) }); invalidar('/api/compras'); invalidar('/api/tesoreria'); return r; };
export const guardar = (f: Record<string, unknown>) => post('guardar', f);
export const anular = (id: number, motivo: string) => post('anular', { id, motivo });
export const pagar = (f: Record<string, unknown>) => post('pagar', f);
export const anularPago = (pago_id: number, motivo: string) => post('anular_pago', { pago_id, motivo });
export async function bajarTxt606(periodo: string) {
  const b = await apiBlob(`/api/compras/txt606?periodo=${periodo}`), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `DGII_F_606_${periodo.replace('-', '')}.TXT`; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
export const dinero = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

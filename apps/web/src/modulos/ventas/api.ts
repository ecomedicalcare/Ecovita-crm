import type { ClienteVenta, DocVenta, PaginaVentas, VistaVentas } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de Ventas (fin-4a). */
export const claveLista = (vista: VistaVentas, q: string, p: number) => `/api/ventas/lista?${new URLSearchParams({ vista, ...(q ? { q } : {}), ...(p > 1 ? { p: String(p) } : {}) })}`;
export const lista = (k: string) => api<PaginaVentas>(k, { cache: 'no-store' });
export const claveDoc = (id: number) => `/api/ventas/documento?id=${id}`;
export const doc = (id: number) => api<DocVenta>(claveDoc(id), { cache: 'no-store' });
export const clientes = (q: string) => api<ClienteVenta[]>(`/api/ventas/clientes?q=${encodeURIComponent(q)}`);
export interface ItemCat { id: number; codigo: string; nombre: string; precio: number; itbis: number; tipo: string }
export interface Catalogo { items: ItemCat[]; impuestos: { id: number; nombre: string; tasa: number; pred: boolean }[]; tipos: { id: number; codigo: string; nombre: string; uso: string }[] }
export const catalogo = (q = '') => api<Catalogo>(`/api/ventas/catalogo?q=${encodeURIComponent(q)}`);
const post = async <T,>(a: string, b: unknown) => { const r = await api<T>(`/api/ventas/${a}`, { method: 'POST', body: JSON.stringify(b) }); invalidar('/api/ventas'); return r; };
export const guardar = (f: Record<string, unknown>) => post<{ id: number; mensaje: string }>('guardar', f);
export const emitir = (id: number) => post<{ mensaje: string; numero: string; ncf: string }>('emitir', { id });
export const convertir = (id: number) => post<{ id: number; mensaje: string }>('convertir', { id });
export const cobrar = (f: Record<string, unknown>) => post<{ mensaje: string; recibo: string }>('cobrar', f);
export const anularCobro = (cobro_id: number, motivo: string) => post<{ mensaje: string }>('anular_cobro', { cobro_id, motivo });
export const anular = (id: number, motivo: string, nota: string) => post<{ mensaje: string }>('anular', { id, motivo, nota });
export const dinero = (n: number, moneda = 'DOP') => `${moneda === 'DOP' ? 'RD$' : moneda} ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

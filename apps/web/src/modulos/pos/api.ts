import type { ClienteVenta, LineaVenta } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas del POS (pos-1): catálogo completo de Ítems con sus categorías y «vender» (guardar → emitir → cobrar). */
export interface ItemPos { id: number; codigo: string; nombre: string; precio: number; itbis: number; tipo: string; categoria_id: number | null; imagen: string | null }
export interface CatalogoPos { items: ItemPos[]; categorias: { id: number; nombre: string }[] }
export const claveCatalogo = '/api/ventas/pos_catalogo';
export const catalogo = () => api<CatalogoPos>(claveCatalogo, { cache: 'no-store' });

export interface PagoPos { metodo: string; monto: number; referencia: string }
export interface VentaPos { cliente: ClienteVenta; ncf_tipo_id: number; notas: string; credito: boolean; lineas: LineaVenta[]; pagos: PagoPos[] }
export interface Vendida { id: number; numero: string; ncf: string; total: number; cambio: number; recibos: string[]; aviso: string; mensaje: string }
export async function vender(v: VentaPos) {
  const r = await api<Vendida>('/api/ventas/pos_vender', { method: 'POST', body: JSON.stringify(v) });
  invalidar('/api/ventas');
  return r;
}
/** Línea del recibo: la de Ventas más una clave estable (para la animación) y su estado de salida. */
export interface LineaPos extends LineaVenta { k: string; sale?: boolean }

import type { ClienteVenta, LineaVenta } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas del POS (pos-1, docs/plan-pos.md): el catálogo con familias y fotos, y vender en un paso. */
export interface ItemPos { id: number; codigo: string; nombre: string; precio: number; itbis: number; tipo: string; categoria_id: number | null; imagen: string | null }
export interface CatalogoPos { items: ItemPos[]; categorias: { id: number; nombre: string }[]; /** flu-1 (D3) */ medicos?: { id: number; nombre: string }[] }
export const claveCatalogo = '/api/ventas/pos_catalogo';
export const catalogo = () => api<CatalogoPos>(claveCatalogo, { cache: 'no-store' });

/** Una línea del recibo: la clave estable sirve para animar su entrada, su salida y el reacomodo (FLIP). */
export interface LineaPos { k: string; item: ItemPos; cantidad: number; precio: number; descuento_pct: number }
export interface Pago { metodo: string; monto: number; referencia: string }
export interface Venta { uuid?: string; cliente: ClienteVenta; condicion: 'contado' | 'credito'; ncf_tipo_id: number; notas: string; medico_id?: number; cita_id?: number; lineas: LineaVenta[]; pagos: Pago[] }
export interface Vendida { id: number; numero: string; ncf: string; mensaje: string; recibos: string[]; aviso: string }

/** UUID v4 de cada venta. `crypto.randomUUID` solo existe con HTTPS; `getRandomValues` funciona también en http. */
export function nuevoUuid(): string {
  if (typeof crypto.randomUUID === 'function' && window.isSecureContext) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40; b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export async function vender(v: Venta) {
  const r = await api<Vendida>('/api/ventas/pos_vender', { method: 'POST', body: JSON.stringify(v) });
  invalidar('/api/ventas');
  return r;
}

/**
 * Proveedores (finanzas.contactos) y órdenes de compra (compras.*), inventario-3 (docs/modulos/inventario.md, M2 y M5).
 * Borrador → enviada → recibida parcial / total, o cancelada. Recibir crea la entrada de inventario ligada a la orden.
 */
export interface ProveedorInv {
  id: number; nombre: string; nombre_comercial: string; rnc: string; telefono: string; correo: string; direccion: string; persona_contacto: string;
  dias_credito: number; notas: string; activo: boolean; articulos: number; ordenes: number;
}
export type EstadoOC = 'borrador' | 'enviada' | 'parcial' | 'recibida' | 'cancelada';
export const ESTADOS_OC: Record<EstadoOC, { l: string; ico: string; tono: '' | 'info' | 'warn' | 'ok' | 'danger' }> = {
  borrador: { l: 'Borrador', ico: 'file-pen-line', tono: '' },
  enviada: { l: 'Enviada', ico: 'send', tono: 'info' },
  parcial: { l: 'Recibida en parte', ico: 'package-open', tono: 'warn' },
  recibida: { l: 'Recibida', ico: 'package-check', tono: 'ok' },
  cancelada: { l: 'Cancelada', ico: 'ban', tono: 'danger' },
};
export interface LineaOC {
  id: number; articulo_id: number; codigo: string; nombre: string; unidad: string; cantidad: number; recibida: number; pendiente: number; costo_unitario: number; subtotal: number;
}
export interface OrdenCompra {
  id: number; numero: string; estado: EstadoOC; proveedor_id: number; proveedor: string; proveedor_rnc: string; proveedor_tel: string; proveedor_correo: string;
  almacen_id: number | null; almacen: string; fecha_esperada: string | null; notas: string; total: number; lineas_n: number; pendiente_n: number;
  creado_por: string; creado_en: string; enviada_en: string | null; cerrada_en: string | null; motivo_cancelacion: string; entradas: string[];
}
export interface OrdenCompraDet extends OrdenCompra { lineas: LineaOC[] }
export interface PaginaOC { items: OrdenCompra[]; total: number; page: number; pages: number; desde_n: number; hasta_n: number; conteo: Record<EstadoOC | 'abiertas' | 'todas', number> }

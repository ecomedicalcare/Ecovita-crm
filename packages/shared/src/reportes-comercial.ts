import type { KpiRep, RangoInfo } from './reportes.js';

/**
 * rep-2 · Reportes comerciales (como los de Kontab, `docs/plan-reportes.md`): ventas, compras, por cliente, por proveedor,
 * productos y servicios con costo y ganancia, y antigüedad de cuentas por cobrar y por pagar. Todo en pesos (lo de otra
 * moneda con la tasa de su documento); las notas de crédito restan.
 */
export type VistaCom = 'ventas' | 'compras' | 'clientes' | 'proveedores' | 'productos' | 'antiguedad';
export const VISTAS_COM: [VistaCom, string, string][] = [['ventas', 'Ventas', 'trending-up'], ['compras', 'Compras', 'shopping-cart'], ['clientes', 'Por cliente', 'users'],
  ['proveedores', 'Por proveedor', 'truck'], ['productos', 'Productos y servicios', 'package'], ['antiguedad', 'Antigüedad', 'hourglass']];
/** Una fila: por fecha (ventas, compras), por cliente, proveedor o artículo. */
export interface FilaCom {
  k: string; id: number | null; n: number; neto: number; total: number; itbis?: number;
  /** Ventas: lo acreditado por notas; compras y proveedores: lo pagado; clientes: lo cobrado. */ otro?: number;
  saldo?: number; costo?: number | null; ganancia?: number | null; margen?: number | null; detalle?: string;
}
export interface Tramos { corriente: number; d30: number; d60: number; d90: number; mas90: number; total: number }
export interface FilaAnt extends Tramos { k: string; id: number | null; docs: number }
export interface ComercialRep {
  vista: VistaCom; rango: RangoInfo; kpis: Record<string, KpiRep | undefined>; serie: { k: string; a: number; b: number }[] | null; filas: FilaCom[];
  antiguedad: { cxc: { filas: FilaAnt[]; total: Tramos } | null; cxp: { filas: FilaAnt[]; total: Tramos } | null } | null;
  permisos: { ventas: boolean; compras: boolean }; nota: string;
}

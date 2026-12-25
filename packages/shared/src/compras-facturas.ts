import { redondear2 } from './ventas.js';

/**
 * Compras (fin-7c1, docs/plan-finanzas.md): facturas de proveedor con sus datos del Formato 606 de la DGII, retenciones,
 * pagos parciales desde caja o banco y el reporte 606 (compras + gastos con NCF). Tipos compartidos API ↔ pantalla.
 */
export type EstadoCompra = 'pendiente' | 'parcial' | 'pagada' | 'anulada';
export type VistaCompras = 'por_pagar' | 'pagadas' | 'todas' | 'anuladas';
export const VISTAS_COMPRAS: [VistaCompras, string, string][] = [
  ['por_pagar', 'Por pagar', 'hourglass'], ['pagadas', 'Pagadas', 'circle-check'], ['todas', 'Todas', 'list'], ['anuladas', 'Anuladas', 'ban'],
];
export const ESTADO_COMPRA: Record<EstadoCompra, [string, string]> = {
  pendiente: ['Por pagar', 'warn'], parcial: ['Pago parcial', 'info'], pagada: ['Pagada', 'ok'], anulada: ['Anulada', 'danger'],
};

/** Tipo de bienes y servicios comprados (casilla 3 del 606). */
export const TIPOS_BIENES_606: [string, string][] = [
  ['01', 'Gastos de personal'], ['02', 'Gastos por trabajos, suministros y servicios'], ['03', 'Arrendamientos'], ['04', 'Gastos de activos fijos'],
  ['05', 'Gastos de representación'], ['06', 'Otras deducciones admitidas'], ['07', 'Gastos financieros'], ['08', 'Gastos extraordinarios'],
  ['09', 'Compras y gastos que forman parte del costo de venta'], ['10', 'Adquisiciones de activos'], ['11', 'Gastos de seguros'],
];
/** Tipo de retención en ISR (casilla 19 del 606). */
export const TIPOS_RET_ISR: [string, string][] = [
  ['01', 'Alquileres'], ['02', 'Honorarios por servicios independientes'], ['03', 'Otras rentas'], ['04', 'Otras rentas (rentas presuntas)'],
  ['05', 'Intereses pagados a personas jurídicas residentes'], ['06', 'Intereses pagados a personas físicas residentes'],
  ['07', 'Retención por proveedores del Estado'], ['08', 'Juegos telefónicos'],
];
/** Forma de pago (casilla 25 del 606). */
export const FORMAS_PAGO_606: [string, string][] = [
  ['01', 'Efectivo'], ['02', 'Cheque / transferencia / depósito'], ['03', 'Tarjeta de crédito o débito'], ['04', 'Compra a crédito'],
  ['05', 'Permuta'], ['06', 'Nota de crédito'], ['07', 'Mixto'],
];

export interface FacturaCompra {
  /** fin-14c: el id público (UUID) que va en la API. */ publicId?: string;
  id: number; numero: string; proveedor_id: number | null; proveedor: string; rnc: string; ncf: string; ncf_modificado: string;
  tipo_bienes: string; fecha: string; vence: string | null; concepto_id: number | null; concepto: string; cuenta_id: number | null; centro_costo_id: number | null;
  servicios: number; bienes: number; itbis: number; itbis_costo: boolean; ret_itbis_pct: number; itbis_retenido: number;
  isr_tipo: string; ret_isr_pct: number; isr_retenido: number; isc: number; otros: number; propina: number;
  total: number; a_pagar: number; pagado: number; saldo: number; estado: EstadoCompra; asiento: string; notas: string;
  vencida: boolean; dias: number | null; pagos: number;
}
export interface PagoCompra {
  id: number; fecha: string; monto: number; origen: string; origen_nombre: string; forma: string; referencia: string; asiento: string; anulado: boolean; por: string;
}
export interface PaginaCompras {
  items: FacturaCompra[]; total: number; page: number; pages: number; vistas: Record<VistaCompras, number>;
  pulso: { porPagar: number; vencido: number; compradoMes: number; retenidoMes: number };
}

/** Una fila del 606 (de una compra o de un gasto con NCF) con lo que le falta para enviarse. */
export interface Fila606 {
  origen: 'compra' | 'gasto'; id: number; numero: string; rnc: string; tipo_id: string; tipo_bienes: string; ncf: string; ncf_modificado: string;
  fecha: string; fecha_pago: string; servicios: number; bienes: number; total: number; itbis: number; itbis_retenido: number;
  itbis_proporcional: number; itbis_costo: number; itbis_adelantar: number; isr_tipo: string; isr_retenido: number; isc: number; otros: number; propina: number;
  forma: string; proveedor: string; problemas: string[];
}
export interface Reporte606 { periodo: string; filas: Fila606[]; listos: number; totales: Record<string, number>; rnc_emisor: string }

/** Cálculo único de una factura de compra (pantalla y API usan el mismo). */
export function calcularCompra(f: { servicios: number; bienes: number; itbis: number; ret_itbis_pct: number; ret_isr_pct: number; isc: number; otros: number; propina: number }) {
  const r = (n: number) => redondear2(Number(n) || 0);
  const total = r(f.servicios + f.bienes + f.itbis + f.isc + f.otros + f.propina);
  const itbis_retenido = r((f.itbis * f.ret_itbis_pct) / 100), isr_retenido = r(((f.servicios + f.bienes) * f.ret_isr_pct) / 100);
  return { total, itbis_retenido, isr_retenido, a_pagar: r(total - itbis_retenido - isr_retenido) };
}

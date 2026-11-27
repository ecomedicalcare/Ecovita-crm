/**
 * Estado de cuenta por contacto (fin-7c2): lo que el cliente le debe a la clínica (facturas y cobros) y lo que la clínica
 * le debe al proveedor (compras, pagos y gastos), en orden de fecha con el saldo corrido y la antigüedad de lo abierto.
 */
export type TipoMovCuenta = 'factura' | 'cobro' | 'nota_credito' | 'compra' | 'pago' | 'gasto' | 'pago_gasto';
export type LadoCuenta = 'cobrar' | 'pagar';
export interface MovCuenta {
  fecha: string; tipo: TipoMovCuenta; lado: LadoCuenta; documento: string; detalle: string;
  cargo: number; abono: number; saldo: number; ruta: string | null; vence: string | null; abierto: number;
}
export interface LadoEstado { inicial: number; cargos: number; abonos: number; final: number; vencido: number; tramos: Record<'por_vencer' | 'd0_30' | 'd31_60' | 'd61_90' | 'd90', number> }
export interface EstadoCuenta {
  contacto: { id: number; nombre: string; rnc: string; tipo: string; correo: string; telefono: string; direccion: string; dias_credito: number };
  desde: string; hasta: string; movimientos: MovCuenta[]; cobrar: LadoEstado | null; pagar: LadoEstado | null;
}
export const TIPO_MOV_CUENTA: Record<TipoMovCuenta, [string, string]> = {
  factura: ['Factura', 'receipt-text'], cobro: ['Cobro', 'circle-check'], nota_credito: ['Nota de crédito', 'receipt-text'], compra: ['Compra', 'shopping-cart'], pago: ['Pago', 'banknote'], gasto: ['Gasto', 'receipt'], pago_gasto: ['Pago de gasto', 'banknote'],
};

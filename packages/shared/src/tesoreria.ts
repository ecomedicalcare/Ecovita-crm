/**
 * Tesorería (fin-7a, docs/plan-finanzas.md): cuentas de banco y cajas chicas (contabilidad.bancos / caja_chica del CRM)
 * con su saldo y sus movimientos; transferencias entre cuentas; cada movimiento puede llevar su asiento contable.
 */
export type TipoCuentaTes = 'banco' | 'caja';
export const MOV_CAJA: [string, string, 1 | -1][] = [['ingreso', 'Ingreso', 1], ['reposicion', 'Reposición del fondo', 1], ['gasto', 'Gasto / salida', -1]];
export const MOV_BANCO: [string, string, 1 | -1][] = [['deposito', 'Depósito', 1], ['nota_credito', 'Nota de crédito', 1], ['transferencia', 'Transferencia recibida', 1],
  ['retiro', 'Retiro', -1], ['cargo', 'Cargo / comisión', -1]];
export const signoMov = (t: TipoCuentaTes, mov: string): 1 | -1 => ((t === 'caja' ? MOV_CAJA : MOV_BANCO).find(([k]) => k === mov)?.[2] ?? 1);

export interface CuentaTes {
  tipo: TipoCuentaTes; id: number; nombre: string; detalle: string; numero: string; tipo_cuenta: string; moneda: string; saldo: number; fondo: number;
  cuenta_contable_id: number | null; cuenta_contable: string; estatus: 'activo' | 'inactivo'; movimientos: number; ultimo: string | null;
}
export interface MovTes {
  id: number; fecha: string; tipo: string; monto: number; signo: 1 | -1; descripcion: string; referencia: string; concepto: string;
  asiento_id: number | null; asiento: string; auto: boolean; conciliado: boolean; por: string; saldo: number;
}
export interface PaginaTes {
  cuentas: CuentaTes[];
  pulso: { bancos: number; cajas: number; entradasMes: number; salidasMes: number; sinCuentaContable: number };
  papelera: { tipo: TipoCuentaTes; id: number; nombre: string; detalle: string; borrado: string }[];
}
export interface MovsTes { cuenta: CuentaTes; items: MovTes[]; total: number; page: number; pages: number }
export interface OpcionCta { id: number; codigo: string; nombre: string }

/** Gastos (fin-7b): pendiente / pagado (descuenta la caja o el banco y crea su asiento) / anulado. */
export type EstadoGasto = 'pendiente' | 'pagado' | 'anulado';
export type VistaGastos = 'pendientes' | 'pagados' | 'anulados' | 'todos' | 'papelera';
export const VISTAS_GASTOS: [VistaGastos, string, string][] = [['pendientes', 'Por pagar', 'hourglass'], ['pagados', 'Pagados', 'circle-check'], ['todos', 'Todos', 'list'],
  ['anulados', 'Anulados', 'ban'], ['papelera', 'Papelera', 'trash-2']];
export interface Gasto {
  id: number; numero: string; fecha: string; vence: string | null; proveedor: string; rnc: string; ncf: string; concepto_id: number | null; concepto: string;
  centro_costo_id: number | null; monto: number; itbis: number; total: number; cuenta_id: number | null; estado: EstadoGasto; activo: boolean;
  pago_origen: string; origen_nombre: string; tipo_pago_id: number | null; descripcion: string; asiento: string; vencido: boolean; dias: number | null; foto: boolean;
}
export interface PaginaGastos {
  items: Gasto[]; total: number; page: number; pages: number; vistas: Record<VistaGastos, number>;
  pulso: { porPagar: number; vencido: number; pagadoMes: number; gastosMes: number };
}
export interface CxP {
  corte: string; total: number; tramos: Record<'por_vencer' | 'd0_30' | 'd31_60' | 'd61_90' | 'd90', number>;
  proveedores: { proveedor: string; contacto_id: number | null; n: number; total: number; por_vencer: number; d0_30: number; d31_60: number; d61_90: number; d90: number }[];
}
export const ncfGastoValido = (n: string) => /^(B\d{10}|E\d{12})$/.test(n.toUpperCase());

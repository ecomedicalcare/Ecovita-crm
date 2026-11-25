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

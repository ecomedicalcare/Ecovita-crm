/**
 * rep-3 · Reportes › Inventario: conciliación del almacén contra la contabilidad al corte (como Kontab) y accesos a los
 * reportes que ya viven en Inventario (sin copiarlos).
 */
export interface FilaConcInv {
  id: number; codigo: string; nombre: string; unidad: string; categoria: string;
  /** Al corte: cantidad, costo promedio y valor (kardex: el valor de hoy menos lo que se movió después del corte). */
  cantidad: number; costo: number; valor: number;
}
export interface AlmacenConc { id: number; nombre: string; articulos: number; valor: number }
export interface CuentaConc { id: number; codigo: string; nombre: string; saldo: number; elegida: boolean }
export interface ConciliacionInv {
  corte: string; generado: string;
  /** Valor del almacén (kardex) y saldo de las cuentas de inventario elegidas, al corte. */
  valor_almacen: number; saldo_contable: number | null; diferencia: number | null;
  cuentas: CuentaConc[]; almacenes: AlmacenConc[]; filas: FilaConcInv[];
  /** Avisos que explican diferencias: artículos sin costo, con existencia negativa y movimientos posteriores al corte. */
  sin_costo: number; negativos: number; movs_despues: number;
  permisos: { contabilidad: boolean };
}

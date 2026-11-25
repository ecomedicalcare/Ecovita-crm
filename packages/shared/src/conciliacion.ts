/**
 * Conciliación (fin-7d1): bancaria (extracto del banco contra los movimientos del libro) y contable (saldo de cada caja o
 * banco contra su cuenta en el mayor, la del CRM).
 */
export type EstadoLinea = 'pendiente' | 'emparejada' | 'creada' | 'ignorada';
export interface LineaExtracto { id: number; fecha: string; descripcion: string; referencia: string; monto: number; estado: EstadoLinea; auto: boolean; movimiento_id: number | null; mov: string }
export interface MovLibro { id: number; fecha: string; tipo: string; monto: number; descripcion: string; referencia: string; emparejado: boolean }
export interface Conciliacion {
  id: number; banco_id: number; banco: string; desde: string | null; hasta: string; saldo_extracto: number; estado: 'abierta' | 'cerrada';
  archivo: string; notas: string; creado: string; cerrada: string | null; lineas_n: number; pendientes: number; diferencia: number | null;
}
export interface ResumenConciliacion {
  saldo_extracto: number; saldo_libros: number; transito_entradas: number; transito_salidas: number; banco_sin_libro: number;
  banco_ajustado: number; libros_ajustado: number; diferencia: number;
}
export interface DetalleConciliacion { conciliacion: Conciliacion; lineas: LineaExtracto[]; libro: MovLibro[]; resumen: ResumenConciliacion }
export interface Previa {
  columnas: string[]; mapa: Record<'fecha' | 'descripcion' | 'referencia' | 'monto' | 'debito' | 'credito', number>;
  filas: { fecha: string; descripcion: string; referencia: string; monto: number }[]; total: number; errores: string[];
}
export interface ConcContable {
  tipo: 'caja' | 'banco'; id: number; nombre: string; saldo: number; cuenta: string; contable: number | null; diferencia: number | null;
  sin_asiento: number; sin_asiento_monto: number; compartida: number; asientos_sin_mov: number; asientos_sin_mov_monto: number; ultima: string | null;
}

/** Tasas de cambio (fin-7d2): compra y venta por día; Ventas usa la de venta vigente en la fecha del documento. */
export type MonedaExt = 'USD' | 'EUR';
export interface TasaCambio { id: number; fecha: string; moneda: MonedaExt; compra: number; venta: number; fuente: string; notas: string; por: string }
export interface TasasHoy { actual: Record<MonedaExt, (TasaCambio & { anterior: number | null; dias: number }) | null>; historial: TasaCambio[] }

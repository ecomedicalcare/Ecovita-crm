/**
 * Contabilidad (fin-8, docs/plan-finanzas.md): plan de cuentas, diarios, asientos (manuales y automáticos), mayor,
 * catálogos y el resumen. Misma regla que contabilidad.php del CRM: el asiento cuadra al centavo, cada línea lleva Debe
 * O Haber, solo cuentas activas que permiten movimiento, período abierto, y los asientos automáticos (cita:, gasto:,
 * compra:, mov:, cierre:, reversa:…) no se tocan a mano: se deshacen desde su origen.
 */
export type TipoCuentaCtb = 'activo' | 'pasivo' | 'patrimonio' | 'ingreso' | 'costo' | 'gasto';
export const TIPOS_CUENTA_CTB: [TipoCuentaCtb, string, 'deudora' | 'acreedora', string][] = [
  ['activo', 'Activo', 'deudora', 'wallet'], ['pasivo', 'Pasivo', 'acreedora', 'landmark'], ['patrimonio', 'Patrimonio', 'acreedora', 'building-2'],
  ['ingreso', 'Ingreso', 'acreedora', 'trending-up'], ['costo', 'Costo', 'deudora', 'package'], ['gasto', 'Gasto', 'deudora', 'receipt'],
];
export interface CuentaCtb {
  id: number; codigo: string; nombre: string; tipo: TipoCuentaCtb; naturaleza: 'deudora' | 'acreedora'; padre_id: number | null; nivel: number;
  movimiento: boolean; saldo_inicial: number; activa: boolean; saldo: number; lineas: number; hijos: number;
}
export type EstadoAsiento = 'borrador' | 'confirmado' | 'cancelado';
export const ESTADO_ASIENTO: Record<EstadoAsiento, [string, string]> = { borrador: ['Borrador', 'warn'], confirmado: ['Confirmado', 'ok'], cancelado: ['Cancelado', 'danger'] };
/** De dónde salió un asiento automático (prefijo de su referencia) y dónde se deshace. */
export const ORIGEN_ASIENTO: [string, string, string][] = [
  ['cita:', 'Cobro de cita', 'Se anula el cobro en la Agenda'], ['gasto:', 'Gasto pagado', 'Se anula el gasto en Tesorería'],
  ['compra:', 'Factura de proveedor', 'Se anula o edita en Compras'], ['pago_compra:', 'Pago a proveedor', 'Se anula el pago en Compras'],
  ['mov:', 'Movimiento de caja o banco', 'Se registra el movimiento contrario en Tesorería'], ['venta:', 'Factura de venta', 'Se anula la factura en Ventas'],
  ['cobro:', 'Cobro de factura', 'Se anula el cobro en Ventas'], ['cierre:', 'Cierre del año', 'Se revierte el cierre en Períodos'],
  ['reversa:', 'Reversa automática', 'No se toca'], ['trf:', 'Transferencia', 'Se registra la transferencia contraria'],
];
export const origenAsiento = (ref: string) => ORIGEN_ASIENTO.find(([p]) => ref.toLowerCase().startsWith(p)) ?? null;

export interface AsientoCtb {
  /** fin-14c: el id público (UUID) que va en la API. */ publicId?: string;
  id: number; numero: string; fecha: string; diario_id: number | null; diario: string; referencia: string; descripcion: string;
  total: number; estado: EstadoAsiento; origen: string; lineas: number; por: string; concepto: string; centro: string;
}
export interface LineaAsientoCtb { id?: number; cuenta_id: number; cuenta: string; descripcion: string; debe: number; haber: number; centro_costo_id: number | null }
export interface AsientoDetCtb extends AsientoCtb { concepto_id: number | null; centro_costo_id: number | null; periodo: string; detalle: LineaAsientoCtb[]; ruta: string | null; deshacer: string }
export interface PaginaAsientos { items: AsientoCtb[]; total: number; page: number; pages: number; totales: { debe: number; borradores: number } }

export interface MovMayor { fecha: string; asiento_id: number; numero: string; descripcion: string; debe: number; haber: number; saldo: number }
export interface MayorCtb { cuenta: CuentaCtb; desde: string; hasta: string; inicial: number; debe: number; haber: number; final: number; movs: MovMayor[] }

export interface ItemCatalogo { id: number; codigo: string; nombre: string; activo: boolean; extra: string; usos: number }
export type CatalogoCtb = 'diarios' | 'centros' | 'conceptos' | 'tipos_pago';

export interface SaludCtb { clave: string; ok: boolean; texto: string; ruta: string }
export interface ResumenCtb {
  mes: { ingresos: number; gastos: number; resultado: number; asientos: number; borradores: number; ant_ingresos: number; ant_gastos: number };
  saldos: { efectivo: number; bancos: number; por_cobrar: number; por_pagar: number };
  ultimos: AsientoCtb[]; salud: SaludCtb[]; cuentas: number;
}
/** Línea con signo según la naturaleza: deudora suma el Debe, acreedora el Haber. */
export const saldoNatural = (naturaleza: string, debe: number, haber: number) => (naturaleza === 'acreedora' ? haber - debe : debe - haber);
/** Alerta contable (fin-8c; alertas_generar del CRM, calculadas en vivo): qué pasa, qué tan grave, dónde se arregla. */
export interface AlertaCtb { clave: string; tipo: string; severidad: 'info' | 'warn' | 'danger'; mensaje: string; ruta: string; accion?: 'contabilizar'; descartada: boolean }

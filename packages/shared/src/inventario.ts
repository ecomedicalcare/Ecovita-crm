/**
 * Inventario médico (inventario_helpers.php del CRM, Rondas 10–12; plan aprobado en docs/modulos/inventario.md).
 * Categorías con prefijo de código, áreas, unidades, motivos de entrada y salida, y las reglas de estado, nivel, sugerido
 * y cobertura: las mismas para la pantalla, la API y los PDF.
 */
export interface CatInv { pre: string; ico: string; color: string; area: string }
export const CATEGORIAS_INV: Record<string, CatInv> = {
  'Contraste': { pre: 'CON', ico: 'droplets', color: '#0284c7', area: 'Tomografía' },
  'Imagenología': { pre: 'IMG', ico: 'scan-line', color: '#4f46e5', area: 'Sonografía' },
  'Material Gastable': { pre: 'GAS', ico: 'syringe', color: '#0d9488', area: 'Almacén general' },
  'Medicamentos y emergencia': { pre: 'MED', ico: 'pill', color: '#e11d48', area: 'Almacén general' },
  'Laboratorio': { pre: 'LAB', ico: 'test-tube', color: '#0891b2', area: 'Laboratorio' },
  'Limpieza y desinfección': { pre: 'LIM', ico: 'spray-can', color: '#16a34a', area: 'Limpieza' },
  'Papelería y oficina': { pre: 'PAP', ico: 'paperclip', color: '#d97706', area: 'Administración' },
  'Cocina y cafetería': { pre: 'COC', ico: 'coffee', color: '#a16207', area: 'Cocina' },
  'Lencería': { pre: 'LEN', ico: 'shirt', color: '#db2777', area: 'Almacén general' },
  'Equipos y mantenimiento': { pre: 'EQU', ico: 'wrench', color: '#64748b', area: 'Mantenimiento' },
};
const VIEJAS: Record<string, string> = { Medicamento: 'Medicamentos y emergencia', Equipamiento: 'Equipos y mantenimiento', Instrumental: 'Equipos y mantenimiento',
  Reactivo: 'Laboratorio', 'Insumo Oficina': 'Papelería y oficina' };
const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Nombre canónico (sin distinguir mayúsculas ni espacios) entre las sugeridas y las existentes. */
export function catCanon(cat: string, existentes: string[] = []): string {
  const c = cat.trim().replace(/\s+/g, ' ');
  if (!c) return '';
  return [...Object.keys(CATEGORIAS_INV), ...existentes].find((x) => x.trim().toLowerCase() === c.toLowerCase()) ?? c;
}
/** Ícono, color y prefijo para cualquier categoría (incluidas las viejas del CRM). */
export function catInfo(cat: string): CatInv {
  const c = CATEGORIAS_INV[cat] ?? CATEGORIAS_INV[catCanon(cat)] ?? (VIEJAS[cat] ? CATEGORIAS_INV[VIEJAS[cat]] : undefined);
  if (c) return c;
  return { pre: sinTildes(cat).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'ART', ico: 'package', color: '#7c3aed', area: 'Almacén general' };
}
export const AREAS_INV0 = ['Almacén general', 'Recepción', 'Sonografía', 'Rayos X', 'Mamografía', 'Tomografía', 'Resonancia', 'Densitometría', 'Fluoroscopía',
  'Laboratorio', 'Consultorios', 'Observación / Emergencia', 'Cocina', 'Limpieza', 'Administración', 'Mantenimiento'];
export const UNIDADES_INV0 = ['unidad', 'caja', 'paquete', 'frasco', 'ampolla', 'vial', 'galón', 'litro', 'botella', 'rollo', 'resma', 'par', 'bolsa', 'sobre', 'kit', 'cilindro', 'libra', 'docena'];

export type TipoMov = 'entrada' | 'salida';
export interface SubtipoInv { l: string; ico: string; consumo?: boolean }
export const SUBTIPOS_INV: Record<TipoMov, Record<string, SubtipoInv>> = {
  entrada: {
    compra: { l: 'Compra a proveedor', ico: 'shopping-cart' }, donacion: { l: 'Donación', ico: 'gift' }, devolucion: { l: 'Devolución de un área', ico: 'undo-2' },
    inicial: { l: 'Inventario inicial', ico: 'flag' }, ajuste: { l: 'Ajuste (conteo)', ico: 'scale' },
  },
  salida: {
    consumo: { l: 'Consumo de un área', ico: 'building-2', consumo: true }, estudio: { l: 'Uso en estudios', ico: 'scan-line', consumo: true },
    merma: { l: 'Merma / daño', ico: 'package-x' }, vencido: { l: 'Vencido / descarte', ico: 'calendar-x' }, prestamo: { l: 'Préstamo', ico: 'arrow-right-left' },
    devolucion_prov: { l: 'Devolución a proveedor', ico: 'truck' }, ajuste: { l: 'Ajuste (conteo)', ico: 'scale' },
  },
};
export function subtipoLabel(tipo: string, sub: string | null): string {
  if (sub === 'conteo') return 'Conteo físico';
  if (sub === 'reverso') return 'Reverso de movimiento';
  if (sub === 'transferencia') return 'Transferencia entre almacenes';
  return SUBTIPOS_INV[tipo as TipoMov]?.[sub ?? '']?.l ?? (tipo === 'entrada' ? 'Entrada' : 'Salida');
}

export type EstadoInv = 'sin_registro' | 'agotado' | 'critico' | 'bajo' | 'exceso' | 'ok';
export const ESTADOS_INV: Record<EstadoInv, { l: string; c: string }> = {
  sin_registro: { l: 'Sin registrar', c: '#94a3b8' }, agotado: { l: 'Agotado', c: '#dc2626' }, critico: { l: 'Bajo mínimo', c: '#ea580c' },
  bajo: { l: 'Por reponer', c: '#d97706' }, exceso: { l: 'Sobre máximo', c: '#2563eb' }, ok: { l: 'En orden', c: '#059669' },
};
export interface StockInv { stock_actual: number; stock_minimo: number; stock_maximo: number | null; entradas_total: number; stock_inicial: number }
/** iv_estado: sin registrar, agotado, bajo mínimo, por reponer (mínimo × factor), sobre máximo o en orden. */
export function estadoInv(a: StockInv, factor = 1.5): EstadoInv {
  const s = a.stock_actual, min = a.stock_minimo, max = a.stock_maximo ?? 0;
  if (s <= 0 && a.entradas_total <= 0 && a.stock_inicial <= 0) return 'sin_registro';
  if (s <= 0) return 'agotado';
  if (min > 0 && s <= min) return 'critico';
  if (min > 0 && s <= min * factor) return 'bajo';
  if (max > 0 && s > max) return 'exceso';
  return 'ok';
}
/** iv_nivel: 0–100 contra el máximo, o contra 2× el mínimo si no hay máximo. */
export function nivelInv(a: StockInv): number {
  const s = a.stock_actual, min = a.stock_minimo, max = a.stock_maximo ?? 0;
  const tope = max > 0 ? max : min > 0 ? min * 2 : Math.max(s, 1);
  return Math.max(0, Math.min(100, Math.round((s / Math.max(tope, 0.01)) * 100)));
}
/** iv_sugerido: lo que conviene pedir, hasta el máximo (o 2× el mínimo). */
export function sugeridoInv(a: StockInv): number {
  const max = a.stock_maximo ?? 0, obj = max > 0 ? max : a.stock_minimo * 2;
  return Math.max(0, Math.ceil(obj - a.stock_actual));
}

export type VistaInv = 'todos' | 'reponer' | 'agotados' | 'vencer' | 'sin_registro' | 'inactivos' | 'movimientos';
export const VISTAS_INV: [VistaInv, string, string, string][] = [
  ['todos', 'Todos', 'boxes', '#7c3aed'], ['reponer', 'Por reponer', 'shopping-cart', '#ea580c'], ['agotados', 'Agotados', 'package-x', '#dc2626'],
  ['vencer', 'Por vencer', 'calendar-clock', '#d97706'], ['sin_registro', 'Sin registrar', 'circle-dashed', '#64748b'], ['inactivos', 'Inactivos', 'eye-off', '#94a3b8'],
  ['movimientos', 'Movimientos', 'arrow-left-right', '#2563eb'],
];
export type OrdenInv = 'nombre' | 'codigo' | 'stock' | 'valor' | 'movido' | 'recientes' | 'cobertura' | 'vence';
export const ORDENES_INV: [OrdenInv, string][] = [['nombre', 'Nombre'], ['codigo', 'Código'], ['stock', 'Más urgente'], ['valor', 'Mayor valor'],
  ['movido', 'Movido hace poco'], ['recientes', 'Agregados hace poco'], ['cobertura', 'Menos días de cobertura'], ['vence', 'Vence antes']];
export interface FiltrosInv { vista: VistaInv; q: string; categoria: string; area: string; almacen: number; orden: OrdenInv; tipo: '' | 'entrada' | 'salida' | 'ajuste' | 'transferencia'; desde: string; hasta: string }
export const FILTROS_INV0: FiltrosInv = { vista: 'todos', q: '', categoria: '', area: '', almacen: 0, orden: 'nombre', tipo: '', desde: '', hasta: '' };

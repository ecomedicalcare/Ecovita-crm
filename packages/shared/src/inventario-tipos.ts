import type { EstadoInv } from './inventario.js';

/** Almacén (central o de un área) y lote con su vencimiento (inventario-2). */
export interface AlmacenInv { id: number; nombre: string; tipo: 'central' | 'area'; area: string; activo: boolean; articulos: number; valor: number }
export interface LoteInv { id: number; articulo_id: number; almacen_id: number; almacen: string; lote: string; vencimiento: string | null; dias_vence: number | null; cantidad: number; costo: number }

/** Tipos de Inventario médico compartidos por la API (/api/inventario/:accion) y la pantalla. */
export interface ArticuloInv {
  id: number; codigo: string; categoria: string; area: string; nombre: string; descripcion: string; unidad: string; presentacion: string; marca: string;
  stock_actual: number; stock_minimo: number; stock_maximo: number | null; entradas_total: number; stock_inicial: number; salidas_total: number;
  ubicacion: string; proveedor: string; costo_unitario: number; ult_entrada: string | null; ult_salida: string | null; estatus: string; notas: string;
  lote: string; fecha_vencimiento: string | null; codigo_barras: string; valor: number; estado: EstadoInv; nivel: number; sugerido: number;
  consumo_dia: number; cobertura: number | null; dias_vence: number | null; cat_ico: string; cat_color: string; ult_mov: string | null;
}
export interface MovInv {
  id: number; articulo_id: number; tipo: 'entrada' | 'salida'; subtipo: string | null; subtipo_l: string; cantidad: number; grupo: string; referencia: string;
  area: string; responsable: string; receptor: string; costo: number; saldo: number | null; revierte_id: number | null; revertido: boolean; lote: string;
  vencimiento: string | null; valor: number; codigo: string; nombre: string; unidad: string; categoria: string; cat_ico: string; cat_color: string; creado_en: string;
  almacen: string; almacen_destino: string;
}
export interface PaginaInv<T> { items: T[]; total: number; page: number; pages: number; desde_n: number; hasta_n: number }
export interface PaginaArtInv extends PaginaInv<ArticuloInv> { valor: number }
export interface PaginaMovInv extends PaginaInv<MovInv> { entradas_valor: number; salidas_valor: number }
export type AlertaInv = ArticuloInv & { tipo: EstadoInv | 'vencido' | 'vence' };
export interface ResumenInv {
  ts: string; kpi: Record<'activos' | 'valor' | 'agotados' | 'criticos' | 'bajos' | 'en_orden' | 'sin_registro' | 'vencidos' | 'por_vencer' | 'inactivos' | 'reponer', number>;
  serie: { d: string; e: number; s: number; ne: number; ns: number }[]; areas: { area: string; v: number; n: number }[]; alertas: AlertaInv[];
  categorias: { c: string; n: number; v: number; ico: string; color: string; pre: string; area: string }[]; hoy: { e: number; s: number }; ajustes: { dias_vencer: number; factor: number };
}
export interface KardexMovInv {
  id: number; tipo: 'entrada' | 'salida'; subtipo: string | null; subtipo_l: string; cantidad: number; grupo: string; referencia: string; area: string; responsable: string;
  receptor: string; costo: number; lote: string; vencimiento: string | null; saldo: number; revierte_id: number | null; revertido: boolean; notas: string; creado_en: string;
  almacen: string; almacen_destino: string;
}
export interface KardexInv { articulo: ArticuloInv; movimientos: KardexMovInv[]; serie: [string, number][]; areas: { area: string; c: number }[]; lotes: LoteInv[] }
export interface OpcionesInv {
  perm: { mover: boolean; editar: boolean; eliminar: boolean; exportar: boolean }; ajustes: { dias_vencer: number; factor: number };
  almacenes: AlmacenInv[]; areas: string[]; unidades: string[]; categorias: string[]; proveedores: string[]; proveedores_cat: { id: number; nombre: string }[]; ubicaciones: string[]; usuario: string;
}
export interface ResultadoDocInv { numero: string; ids: number[]; lineas: number; total: number; tipo: 'entrada' | 'salida' | 'transferencia'; cambios: string[]; msg: string }
/** Membrete del centro para los PDF (el mismo de Evaluación médica). */
export interface CentroInv { nombre: string; comercial: string; slogan: string; direccion: string; telefono: string; whatsapp: string; rnc: string; email: string; web: string; logo: string | null }
export interface ComprobanteInv {
  numero: string; tipo: 'entrada' | 'salida' | 'transferencia'; subtipo: string | null; subtipo_l: string; referencia: string; proveedor: string; area: string; receptor: string; responsable: string;
  almacen: string; almacen_destino: string;
  notas: string; firma_responsable: string | null; firma_receptor: string | null; total: number; creado_en: string; lineas: MovInv[];
}
export type TipoRepInv = 'existencias' | 'reposicion' | 'movimientos' | 'consumo' | 'vencimientos' | 'conteo';
export interface ReporteInv {
  tipo: TipoRepInv; centro: CentroInv; filtros: { categoria: string; area: string; ubicacion: string; q: string; ciego: boolean }; almacen: string;
  lotes?: (LoteInv & { codigo: string; nombre: string; unidad: string; presentacion: string })[]; desde: string; hasta: string; generado: string;
  articulos?: ArticuloInv[]; movimientos?: MovInv[]; consumo?: { area: string; codigo: string; nombre: string; unidad: string; cant: number; valor: number; n: number; color: string }[];
  dias?: number; ciego?: boolean;
}

/**
 * Ítems · catálogo de servicios y productos (item.php / item-actions.php del CRM). Lo comparten la API y la web.
 * Ficha de paridad: docs/modulos/item.md.
 */
export type TipoItem = 'servicio' | 'producto';
export type VistaItem = 'todos' | 'servicio' | 'producto' | 'stock_bajo' | 'sin_precio';
export type OrdenItem = 'codigo' | 'nombre' | 'categoria' | 'precio_d' | 'precio_a' | 'stock' | 'recientes';
/** Pestañas: [valor, etiqueta, ícono, color, clave del contador en el pulso]. */
export const VISTAS_ITEM: readonly [VistaItem, string, string, string, keyof PulsoItems['n']][] = [
  ['todos', 'Todos', 'layers', '#0891b2', 'total'], ['servicio', 'Servicios', 'stethoscope', '#7c3aed', 'servicios'],
  ['producto', 'Productos', 'package', '#d97706', 'productos'], ['stock_bajo', 'Stock bajo', 'triangle-alert', '#dc2626', 'stock_bajo'],
  ['sin_precio', 'Sin precio', 'badge-dollar-sign', '#64748b', 'sin_precio'],
];
export const ORDENES_ITEM: readonly [OrdenItem, string][] = [['codigo', 'Código'], ['nombre', 'Nombre A → Z'], ['categoria', 'Categoría'],
  ['precio_d', 'Mayor precio'], ['precio_a', 'Menor precio'], ['stock', 'Stock más bajo'], ['recientes', 'Editados recientemente']];
export const POR_PAGINA_ITEM = [12, 24, 48, 96] as const;
export interface FiltrosItem { vista: VistaItem; q: string; categoria: number; subcategoria: number; unidad: number; estado: '' | 'activo' | 'inactivo'; orden: OrdenItem; per: number }
export const FILTROS_ITEM0: FiltrosItem = { vista: 'todos', q: '', categoria: 0, subcategoria: 0, unidad: 0, estado: '', orden: 'codigo', per: 24 };
/** Código interno ITM-00001 (itemCodigo del CRM). */
export const codigoItm = (n: number) => `ITM-${String(Math.max(0, Math.trunc(n || 0))).padStart(5, '0')}`;

export interface ItemCat {
  id: number; numero: number; codigo: string; nombre: string; tipo_item: TipoItem; descripcion: string; precio: number; itbis_pct: number;
  sku: string; codigo_barra: string; referencia: string; marca: string; estatus: 'activo' | 'inactivo' | 'eliminado'; imagen: string | null;
  stock_actual: number; stock_minimo: number; costo_promedio: number; categoria_id: number | null; subcategoria_id: number | null; unidad_id: number | null;
  duracion_minutos: number; /** ag-4: «Se agenda (crea cita)» al facturarlo. */ requiere_cita?: boolean; /** ag-1c: sala o equipo que usa. */ recurso_id?: number | null;
  /** res-1: reserva en línea. */ web_visible?: boolean; web_categoria?: string; web_preparacion?: string; web_destacado?: boolean;
  /** map-1: región del mapa vascular que habilita (null = no es un mapeo). */ mapeo_region?: 'mi' | 'cuello' | 'ms' | 'abdomen' | null;
  /** map-6: región del Doppler (null = no es un estudio vascular); el mapeo usa mapeo_region. */ vascular_region?: 'mi' | 'cuello' | 'ms' | 'abdomen' | null;
  /** map-6: sistema del Doppler o del mapeo, para pegar cada mapeo a su Doppler. */ vascular_sistema?: 'arterial' | 'venoso' | 'ambos' | null;
  actualizado_en: string | null; categoria: string; subcategoria: string; unidad: string; unidad_abrev: string; inventariable: boolean;
  borrado_en?: string | null; borrado_por?: string; motivo?: string;
}
export interface ItemDet extends ItemCat {
  cuenta_compra_id: number | null; cuenta_venta_id: number | null; cuenta_costo_id: number | null;
  cuenta_compra: string; cuenta_venta: string; cuenta_costo: string;
}
export interface PaginaItems { items: ItemCat[]; total: number; page: number; per_page: number; pages: number; desde_n: number; hasta_n: number }
export interface PulsoItems {
  n: { total: number; servicios: number; productos: number; activos: number; inactivos: number; sin_precio: number; stock_bajo: number; agotados: number;
    inv_total: number; valor_inv: number; precio_prom: number; papelera: number; actualizado: string | null };
  categorias: { id: number; nombre: string; n: number }[]; sin_categoria: number;
}
export interface CategoriaItem { id: number; nombre: string; tipo_item: TipoItem; orden: number; activo: boolean; items: number }
export interface SubcategoriaItem { id: number; categoria_id: number; nombre: string; pacs_modalidad: string; activo: boolean; items: number; categoria: string }
export interface UnidadItem { id: number; nombre: string; abreviatura: string; es_inventariable: boolean; activo: boolean; items: number }
export interface PrefsItems {
  vista: 'tabla' | 'mosaico'; per: number; orden: OrdenItem; modo: 'intercambiar' | 'correr'; arrastre: boolean; confirmar: boolean;
  nuevo: { tipo_item: TipoItem; itbis_pct: number; duracion_minutos: number; categoria_id: number; unidad_id: number };
}
export interface OpcionesItems {
  perm: { crear: boolean; editar: boolean; cfg: boolean };
  categorias: CategoriaItem[]; subcategorias: SubcategoriaItem[]; unidades: UnidadItem[];
  cuentas: { id: number; codigo: string; nombre: string }[]; prefs: PrefsItems; siguiente: number;
  /** ag-1c: salas y equipos activos (Configuraciones › Horarios y feriados). */ recursos?: { id: number; nombre: string; tipo: 'sala' | 'equipo' }[];
}
/** Precio al paciente con ITBIS. */
export const totalItem = (precio: number, itbis: number) => Math.round(precio * (1 + (itbis || 0) / 100) * 100) / 100;

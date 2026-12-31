import type { ItemDet, OpcionesItems, RegionMapa, SistemaVascular } from '@ecovita/shared';

/** Estado del formulario (los name del CRM): números como texto para no pelear con el teclado. */
export interface FormItem {
  id: number; tipo_item: 'servicio' | 'producto'; nombre: string; estatus: 'activo' | 'inactivo'; descripcion: string; categoria_id: number; subcategoria_id: number;
  unidad_id: number; marca: string; precio: string; itbis_pct: string; duracion_minutos: string; stock_actual: string; stock_minimo: string; costo_promedio: string;
  sku: string; codigo_barra: string; referencia: string; cuenta_compra_id: number; cuenta_venta_id: number; cuenta_costo_id: number;
  imagen: string | null; imagen_b64: string; quitar_imagen: boolean;
  /** ag-4 / D-A1: «Se agenda (crea cita)» al facturarlo */ requiere_cita: boolean;
  /** ag-1c: sala o equipo que usa (0 = ninguno) */ recurso_id: number;
  /** res-1: reserva en línea */ web_visible: boolean; web_categoria: string; web_preparacion: string; web_destacado: boolean;
  /** map-1: región del mapa vascular que habilita ('' = no es un mapeo) */ mapeo_region: RegionMapa | '';
  /** map-6: región del Doppler ('' = no es un Doppler) y sistema del Doppler o del mapeo */ vascular_region: RegionMapa | ''; vascular_sistema: SistemaVascular | '';
}
export const nuevoForm = (op: OpcionesItems): FormItem => ({
  id: 0, tipo_item: op.prefs.nuevo.tipo_item, nombre: '', estatus: 'activo', descripcion: '', categoria_id: op.prefs.nuevo.categoria_id, subcategoria_id: 0,
  unidad_id: op.prefs.nuevo.unidad_id, marca: '', precio: '0', itbis_pct: String(op.prefs.nuevo.itbis_pct), duracion_minutos: String(op.prefs.nuevo.duracion_minutos),
  stock_actual: '0', stock_minimo: '0', costo_promedio: '0', sku: '', codigo_barra: '', referencia: '', cuenta_compra_id: 0, cuenta_venta_id: 0, cuenta_costo_id: 0,
  imagen: null, imagen_b64: '', quitar_imagen: false, requiere_cita: op.prefs.nuevo.tipo_item === 'servicio', recurso_id: 0,
  web_visible: false, web_categoria: '', web_preparacion: '', web_destacado: false, mapeo_region: '', vascular_region: '', vascular_sistema: '',
});
export const desdeItem = (it: ItemDet): FormItem => ({
  id: it.id, tipo_item: it.tipo_item, nombre: it.nombre, estatus: it.estatus === 'inactivo' ? 'inactivo' : 'activo', descripcion: it.descripcion, categoria_id: it.categoria_id ?? 0,
  subcategoria_id: it.subcategoria_id ?? 0, unidad_id: it.unidad_id ?? 0, marca: it.marca, precio: String(it.precio), itbis_pct: String(it.itbis_pct),
  duracion_minutos: String(it.duracion_minutos), stock_actual: String(it.stock_actual), stock_minimo: String(it.stock_minimo), costo_promedio: String(it.costo_promedio),
  sku: it.sku, codigo_barra: it.codigo_barra, referencia: it.referencia, cuenta_compra_id: it.cuenta_compra_id ?? 0, cuenta_venta_id: it.cuenta_venta_id ?? 0,
  cuenta_costo_id: it.cuenta_costo_id ?? 0, imagen: it.imagen, imagen_b64: '', quitar_imagen: false, requiere_cita: it.requiere_cita ?? it.tipo_item === 'servicio', recurso_id: it.recurso_id ?? 0,
  web_visible: !!it.web_visible, web_categoria: it.web_categoria ?? '', web_preparacion: it.web_preparacion ?? '', web_destacado: !!it.web_destacado, mapeo_region: it.mapeo_region ?? '',
  vascular_region: it.mapeo_region ? '' : it.vascular_region ?? '', vascular_sistema: it.vascular_sistema ?? '',
});
export type PonerForm = (c: Partial<FormItem>) => void;
/** Imagen elegida → WEBP de 1200 px como máximo, en base64 (el CRM aceptaba hasta 4 MB). */
export async function achicarImagen(f: File): Promise<{ b64: string; url: string }> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error('Formato de imagen no soportado (usa JPG, PNG o WEBP).');
  if (f.size > 4 * 1024 * 1024) throw new Error('La imagen no debe superar 4 MB.');
  const bmp = await createImageBitmap(f), k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
  const url = cv.toDataURL('image/webp', 0.88);
  return { url, b64: url.split(',')[1] ?? '' };
}

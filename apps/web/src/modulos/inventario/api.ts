import type { OrdenCompraDet, PaginaOC, ProveedorInv, AlmacenInv, LoteInv, ArticuloInv, FiltrosInv, KardexInv, OpcionesInv, PaginaArtInv, PaginaMovInv, ResultadoDocInv, ResumenInv } from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Inventario médico (inventario-actions.php → /api/inventario/:accion). Los filtros viven en la URL. */
export const B = '/api/inventario/';
export const qs = (o: Record<string, string | number | boolean | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v !== false && v != null).map(([k, v]) => [k, v === true ? '1' : String(v)])).toString();
/** Solo lo que aplica a la vista (artículos o movimientos). */
export const qf = (f: FiltrosInv) => qs(f.vista === 'movimientos' ? { vista: 'movimientos', q: f.q, categoria: f.categoria, area: f.area, almacen: f.almacen, tipo: f.tipo, desde: f.desde, hasta: f.hasta }
  : { vista: f.vista === 'todos' ? '' : f.vista, q: f.q, categoria: f.categoria, area: f.area, almacen: f.almacen, orden: f.orden === 'nombre' ? '' : f.orden });

export const CLAVE_OPC = `${B}opciones`;
export const opciones = () => api<OpcionesInv>(CLAVE_OPC);
export const CLAVE_RES = `${B}resumen`;
export const resumen = () => api<ResumenInv>(CLAVE_RES);
export const claveVistas = (f: FiltrosInv) => `${B}vistas?${qs({ q: f.q, categoria: f.categoria, area: f.area, almacen: f.almacen })}`;
export const vistas = (k: string) => api<Record<string, number>>(k);
export const claveLista = (f: FiltrosInv, page: number) => `${B}${f.vista === 'movimientos' ? 'movimientos' : 'listar'}?${qf(f)}${page > 1 ? `&page=${page}` : ''}`;
export const listaArt = (k: string) => api<PaginaArtInv>(k);
export const listaMov = (k: string) => api<PaginaMovInv>(k);
export const claveKardex = (id: number) => `${B}kardex?id=${id}`;
export const kardex = (id: number) => api<KardexInv>(claveKardex(id), { cache: 'no-store' });
export const articulo = (id: number) => api<ArticuloInv>(`${B}articulo?id=${id}`, { cache: 'no-store' });
export const buscar = (q: string) => api<ArticuloInv[]>(`${B}buscar?${qs({ q })}`, { cache: 'no-store' });
export const lotes = (id: number, almacen = 0) => api<LoteInv[]>(`${B}lotes?${qs({ id, almacen })}`, { cache: 'no-store' });
export const CLAVE_ALM = `${B}almacenes`;
export const almacenes = () => api<AlmacenInv[]>(CLAVE_ALM, { cache: 'no-store' });
export const conteo = (f: { categoria: string; area: string; ubicacion: string; almacen: number }) => api<ArticuloInv[]>(`${B}conteo?${qs(f)}`, { cache: 'no-store' });
export const codigo = (categoria: string) => api<{ codigo: string }>(`${B}siguiente_codigo?${qs({ categoria })}`, { cache: 'no-store' });
export const bajarCsv = (f: FiltrosInv) => descargarArchivo(`${B}csv?${qf(f)}`, 'inventario.csv');

export async function enviar<T = { msg: string }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  refrescar();
  return r;
}
export const registrar = (datos: Record<string, unknown>) => enviar<ResultadoDocInv>('registrar', datos);
export const refrescar = () => { for (const k of ['listar', 'movimientos', 'resumen', 'vistas', 'kardex', 'opciones', 'almacenes', 'ordenes', 'orden', 'proveedores']) invalidar(`${B}${k}`); };

/* Compras (inventario-3): órdenes de compra y proveedores */
export const claveOrdenes = (f: { estado: string; q: string; proveedor?: number }, page: number) => `${B}ordenes?${qs({ ...f, page: page > 1 ? page : 0 })}`;
export const ordenes = (k: string) => api<PaginaOC>(k);
export const claveOrden = (id: number) => `${B}orden?id=${id}`;
export const orden = (id: number) => api<OrdenCompraDet>(claveOrden(id), { cache: 'no-store' });
export const CLAVE_PROV = `${B}proveedores?todos=1`;
export const proveedores = () => api<ProveedorInv[]>(CLAVE_PROV, { cache: 'no-store' });

/** Modales que se abren desde cualquier parte de la página (la URL guarda ?id ?nuevo ?mov como el CRM). */
export type TipoMovUi = 'entrada' | 'salida' | 'transferencia';
export interface PedidoMov { tipo: TipoMovUi; articulos?: { a: ArticuloInv; cantidad?: number; lote_id?: number }[]; subtipo?: string; almacen_id?: number }
export type PaginaArt = PaginaArtInv;
export type PaginaMov = PaginaMovInv;

/* Insumos por estudio (inventario-4) */
export interface EstudioIns { id: number; nombre: string; codigo: string; categoria: string; insumos: number }
export interface InsumoEst { id: number; articulo_id: number; codigo: string; nombre: string; unidad: string; cantidad: number; almacen_id: number | null; almacen: string; stock: number; costo: number }
export const estudiosIns = (q: string) => api<EstudioIns[]>(`${B}estudios_insumos?${qs({ q })}`, { cache: 'no-store' });
export const insumosDe = (item: number) => api<InsumoEst[]>(`${B}insumos?${qs({ item })}`, { cache: 'no-store' });
export const claveFaltantes = (fecha: string) => `${B}faltantes?${qs({ fecha })}`;
export const faltantes = (k: string) => api<{ articulo_id: number; nombre: string; unidad: string; requerido: number; hay: number; citas: number }[]>(k);

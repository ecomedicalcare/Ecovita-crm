import type { FiltrosItem, ItemDet, OpcionesItems, PaginaItems, PulsoItems } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { urlArchivo } from '@/lib/archivos';

/** Ítems (item-actions.php → /api/items/:accion). Los filtros viven en la URL. */
export const B = '/api/items/';
export const qs = (o: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v != null).map(([k, v]) => [k, String(v)])).toString();
export const qf = (f: FiltrosItem) => qs({ vista: f.vista === 'todos' ? '' : f.vista, q: f.q, categoria: f.categoria, subcategoria: f.subcategoria, unidad: f.unidad,
  estado: f.estado, orden: f.orden === 'codigo' ? '' : f.orden, per: f.per === 24 ? '' : f.per });

export const CLAVE_OPC = `${B}opciones`;
export const opciones = () => api<OpcionesItems>(CLAVE_OPC);
export const CLAVE_PULSO = `${B}pulso`;
export const pulso = () => api<PulsoItems>(CLAVE_PULSO);
export const claveLista = (f: FiltrosItem, page: number) => `${B}listar?${qf(f)}${page > 1 ? `&page=${page}` : ''}`;
export const lista = (k: string) => api<PaginaItems>(k);
export const clavePapelera = (q: string, page: number) => `${B}papelera?${qs({ q, page: page > 1 ? page : 0 })}`;
export const claveItem = (id: number) => `${B}item?id=${id}`;
export const item = (id: number) => api<ItemDet>(claveItem(id), { cache: 'no-store' });

export async function enviar<T = { msg: string }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  refrescar();
  return r;
}
export const refrescar = () => { for (const k of ['listar', 'pulso', 'opciones', 'papelera', 'item', 'salud']) invalidar(`${B}${k}`); };
/** Imagen del ítem: incrustada (Ecognia) o del CRM mientras convivan. */
export const imgDe = (src: string | null) => (!src ? null : src.startsWith('data:') ? src : urlArchivo(src));

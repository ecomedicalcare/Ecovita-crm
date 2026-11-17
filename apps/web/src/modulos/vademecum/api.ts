import type { FichaVad, ImportVad, PaginaVad, PermisosVad, ResumenVad } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Vademécum (vademecum-actions.php → /api/vademecum/:accion). */
const B = '/api/vademecum/';
export interface FiltrosVad { q: string; vista: string; categoria: string; forma: string; orden: string }
export const FILTROS0: FiltrosVad = { q: '', vista: 'todos', categoria: '', forma: '', orden: 'az' };
const qs = (o: Record<string, string | number>) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0).map(([k, v]) => [k, String(v)])).toString();

export const CLAVE_RES = `${B}resumen`;
export const CLAVE_PERM = `${B}permisos`;
export const resumen = () => api<ResumenVad>(CLAVE_RES);
export const permisos = () => api<PermisosVad>(CLAVE_PERM);
export const claveLista = (f: FiltrosVad, page: number) => `${B}listar?${qs({ ...f, page })}`;
export const listar = (k: string) => api<PaginaVad>(k);
export const ficha = (id: number) => api<FichaVad>(`${B}ficha?id=${id}`, { cache: 'no-store' });
export const duplicado = (nombre: string, concentracion: string, excepto: number) =>
  api<{ duplicado: { id: number; nombre_comercial: string; concentracion: string | null; activo: boolean } | null }>(`${B}duplicado?${qs({ nombre, concentracion, excepto })}`, { cache: 'no-store' }).then((r) => r.duplicado);
export const exportar = (inactivos: boolean) => api<{ rows: Record<string, unknown>[] }>(`${B}exportar${inactivos ? '?inactivos=1' : ''}`, { cache: 'no-store' }).then((r) => r.rows);

export async function enviar<T = { ok: true; msg: string }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  invalidar(B); invalidar('/api/docmed/');
  return r;
}
export const importar = (d: Record<string, unknown>) => enviar<ImportVad>('importar', d);

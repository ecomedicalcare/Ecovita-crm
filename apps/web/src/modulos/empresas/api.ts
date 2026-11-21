import type { EntradaEmpresa, FichaEmp, FiltrosEmp, ListaEmp } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas del módulo Empresas (empresas-actions.php). */
export const claveLista = (f: FiltrosEmp) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== '' && !(k === 'orden' && v === 'nombre') && !(k === 'p' && v === 1)) s.set(k, String(v));
  return `/api/empresas${s.size ? `?${s}` : ''}`;
};
export const listar = (f: FiltrosEmp) => api<ListaEmp>(claveLista(f));
export const claveFicha = (id: number) => `/api/empresas/${id}`;
export const ficha = (id: number) => api<FichaEmp>(claveFicha(id));
export const datos = (id: number) => api<EntradaEmpresa>(`/api/empresas/${id}?editar=1`);
const enviar = <T>(ruta: string, metodo: string, cuerpo?: unknown) => api<T>(ruta, { method: metodo, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
export const crear = (d: EntradaEmpresa) => enviar<{ id: number; mensaje: string }>('/api/empresas', 'POST', d);
export const editar = (id: number, d: EntradaEmpresa) => enviar<{ id: number; mensaje: string }>(`/api/empresas/${id}`, 'PUT', d);
export const activo = (id: number) => enviar<{ activo: boolean; mensaje: string }>(`/api/empresas/${id}/activo`, 'POST');
export const eliminar = (o: { ids?: number[]; todo?: Pick<FiltrosEmp, 'q' | 'sector' | 'activo' | 'correo'>; motivo?: string }) =>
  enviar<{ eliminadas: number; mensaje: string }>('/api/empresas/eliminar', 'POST', o);
export const refrescar = () => invalidar('/api/empresas');

/** Reporte de salud: todavía en el CRM (su ronda viene después); se abre en otra pestaña. */
/** Reporte de salud en Ecognia (reporte-salud-1), filtrado por la empresa si se da. */
export const reporteRuta = (id?: number) => `/reporte-salud${id ? `?empresa=${id}` : ''}`;

import type { FilaNomina, FiltrosEmpleados, ListaEmpleados, LoteNomina, PreviaNomina } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de los empleados de una empresa (empresas-3). Las escrituras refrescan la ficha y la lista. */
const B = (id: number) => `/api/empresas/${id}/empleados/`;
export const claveEmpleados = (id: number, f: FiltrosEmpleados) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== '' && !(k === 'p' && v === 1)) s.set(k, String(v));
  return `${B(id)}listar${s.size ? `?${s}` : ''}`;
};
export const listarEmpleados = (id: number, f: FiltrosEmpleados) => api<ListaEmpleados>(claveEmpleados(id, f));
export const claveLotes = (id: number) => `${B(id)}lotes`;
export const lotes = (id: number) => api<LoteNomina[]>(claveLotes(id));

const post = async <T>(id: number, accion: string, cuerpo: unknown) => {
  const r = await api<T>(`${B(id)}${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  if (accion !== 'previa') invalidar('/api/empresas'); // también las nóminas recibidas (/api/empresas/:id/portal/)
  return r;
};
export const previa = (id: number, filas: FilaNomina[]) => post<PreviaNomina>(id, 'previa', { filas });
export const importar = (id: number, d: { filas: FilaNomina[]; archivo: string; bajas: boolean; mover: boolean; recibida?: number }) =>
  post<{ lote: number; mensaje: string }>(id, 'importar', d);
export const deshacer = (id: number, lote: number) => post<{ mensaje: string }>(id, 'deshacer', { lote });
export const bajaAlta = (id: number, empleado: number, alta: boolean) => post<{ mensaje: string }>(id, alta ? 'alta' : 'baja', { empleado });
export const editarEmpleado = (id: number, empleado: number, d: { cargo: string; area: string; puesto_riesgo: boolean; fecha_ingreso: string; tipo_examen: string }) =>
  post<{ mensaje: string }>(id, 'editar', { empleado, ...d });

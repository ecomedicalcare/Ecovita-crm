import type { CrearJornada, JornadaDetalle, JornadaFila, ResultadoJornada } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de las jornadas de una empresa (empresas-4). Las escrituras refrescan la ficha, los empleados y la Agenda. */
const B = (id: number) => `/api/empresas/${id}/jornadas/`;
export const claveJornadas = (id: number) => `${B(id)}listar`;
export const listarJornadas = (id: number) => api<{ filas: JornadaFila[] }>(claveJornadas(id));
export const claveDetalle = (id: number, j: number) => `${B(id)}detalle?j=${j}`;
export const detalleJornada = (id: number, j: number) => api<JornadaDetalle>(claveDetalle(id, j));

const post = async <T>(id: number, accion: string, cuerpo: unknown) => {
  const r = await api<T>(`${B(id)}${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/empresas'); invalidar('/api/agenda/'); invalidar('/api/evaluaciones');
  return r;
};
export const crearJornada = (id: number, d: CrearJornada) => post<ResultadoJornada>(id, 'crear', d);
export const cerrarJornada = (id: number, jornada: number) => post<{ msg: string }>(id, 'cerrar', { jornada });
export const anularJornada = (id: number, jornada: number, motivo: string) => post<{ msg: string }>(id, 'anular', { jornada, motivo });

import type { AcuerdoHonorarioEntrada, DatosHonorarios, HistorialHonorarios, ReglaHonorarioEntrada } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Honorarios (hon-1): claves de consulta y llamadas. Cada escritura invalida /api/honorarios/. */
export const CLAVE_HONORARIOS = '/api/honorarios/acuerdos';
export const honorarios = () => api<DatosHonorarios>(CLAVE_HONORARIOS);
export const claveHistorial = (medico: number) => `/api/honorarios/historial?medico=${medico}`;
export const historial = (clave: string) => api<HistorialHonorarios>(clave);

type Respuesta = { mensaje: string };
async function escribir(accion: string, cuerpo: unknown): Promise<Respuesta> {
  const r = await api<Respuesta>(`/api/honorarios/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/honorarios/');
  return r;
}
export const guardarRegla = (r: ReglaHonorarioEntrada) => escribir('regla', r);
export const quitarRegla = (id: number, desde: string) => escribir('quitar-regla', { id, desde });
export const guardarAcuerdo = (a: AcuerdoHonorarioEntrada) => escribir('acuerdo', a);

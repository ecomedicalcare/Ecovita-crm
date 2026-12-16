import type { AcuerdoHonorarioEntrada, DatosHonorarios, DatosSimulacion, HistorialHonorarios, PruebaHonorario, ReglaHonorarioEntrada } from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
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

// hon-1b (H10): el simulador. Lee los cobros del período; el cálculo se hace aquí con la regla de prueba (shared).
export const claveSimular = (medico: number, desde: string, hasta: string) =>
  `/api/honorarios/simular?${new URLSearchParams({ medico: String(medico), desde, hasta })}`;
export const simular = (clave: string) => api<DatosSimulacion>(clave);
export const exportarSimulacion = (medico: number, desde: string, hasta: string, prueba: PruebaHonorario | null) =>
  descargarArchivo(`/api/honorarios/exportar-simulacion?${new URLSearchParams({ medico: String(medico), desde, hasta, ...(prueba ? { prueba: JSON.stringify(prueba) } : {}) })}`,
    `honorarios-${desde}-a-${hasta}.csv`);

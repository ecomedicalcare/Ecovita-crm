import type { FirmaMedicoEval, FormEval, GuardarEval, RespGuardarEval } from '@ecovita/shared';
import { api } from '@/lib/api';
import { refrescar } from '../api';

/** Formulario de la evaluación (evaluacion-medica.php → /api/evaluaciones/form, guardar y firma_medico). */
const B = '/api/evaluaciones/';
export const claveForm = (id: number, pacienteId: number, editar: boolean) =>
  id ? `${B}form?id=${id}${editar ? '&modo=editar' : ''}` : `${B}form?paciente_id=${pacienteId}`;
export const leerForm = (k: string) => api<FormEval>(k, { cache: 'no-store' });
export const firmaMedico = (id: number) => api<FirmaMedicoEval>(`${B}firma_medico?id=${id}`);
export async function guardar(g: GuardarEval): Promise<RespGuardarEval> {
  const r = await api<RespGuardarEval>(`${B}guardar`, { method: 'POST', body: JSON.stringify(g) });
  refrescar();
  return r;
}

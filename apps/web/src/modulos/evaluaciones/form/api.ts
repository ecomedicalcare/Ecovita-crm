import type { UmbralesEval, VersionEval, ArchivoEval, EstadoIaEval, Extraido, FirmaMedicoEval, FormEval, GuardarEval, RespGuardarEval } from '@ecovita/shared';
import { api, apiBlob } from '@/lib/api';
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

/** Estudios adjuntos (evaluacion-2b parte 2): lista, subir, ver, quitar y «Extraer datos» local o con IA. */
export const claveArchivos = (id: number) => `${B}archivos?id=${id}`;
export const archivos = (k: string) => api<ArchivoEval[]>(k, { cache: 'no-store' });
export function subirArchivo(id: number, categoria: string, archivo: File) {
  const fd = new FormData();
  fd.set('id', String(id)); fd.set('categoria', categoria); fd.set('archivo', archivo);
  return api<ArchivoEval>(`${B}subir_archivo`, { method: 'POST', body: fd });
}
export const verArchivo = (id: number) => apiBlob(`${B}archivo?id=${id}`);
export const quitarArchivo = (id: number) => api<{ ok: true }>(`${B}quitar_archivo`, { method: 'POST', body: JSON.stringify({ id }) });
export const extraer = (id: number, ia: boolean) => api<Extraido>(`${B}${ia ? 'extraer_ia' : 'extraer'}`, { method: 'POST', body: JSON.stringify({ id }) });
export const CLAVE_IA = `${B}ia_estado`;
export const estadoIa = () => api<EstadoIaEval>(CLAVE_IA, { cache: 'no-store' });
export const ponerIa = (activa: boolean) => api<EstadoIaEval>(`${B}ia_config`, { method: 'POST', body: JSON.stringify({ activa }) });

/** Buscador CIE-10 (evaluacion-2c): los del motor de hallazgos y el catálogo de Historia clínica. */
export const buscarCie10 = (q: string) => api<{ rows: { codigo: string; nombre: string }[] }>(`${B}cie10?q=${encodeURIComponent(q)}`).then((r) => r.rows);

/** evaluacion-2c parte 2: historial por sección, reapertura con motivo y umbrales del motor. */
export const claveHistorial = (id: number, sec: string) => `${B}historial?id=${id}&sec=${sec}`;
export const historial = (k: string) => api<VersionEval[]>(k, { cache: 'no-store' });
export async function reabrir(id: number, motivo: string) {
  const r = await api<{ ok: true; msg: string }>(`${B}reabrir`, { method: 'POST', body: JSON.stringify({ id, motivo }) });
  refrescar();
  return r;
}
export const guardarUmbrales = (umbrales: UmbralesEval) => api<{ ok: true; msg: string; umbrales: UmbralesEval }>(`${B}umbrales`, { method: 'POST', body: JSON.stringify({ umbrales }) });

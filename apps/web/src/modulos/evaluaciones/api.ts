import type { LineaTiempoEval, OpcionesEval, PacienteBuscaEval, PaginaEval, PulsoEval } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { urlCrm } from '@/lib/crm';

/** Evaluación médica (evaluacion_medica_actions.php → /api/evaluaciones/:accion). */
const B = '/api/evaluaciones/';
export interface FiltrosEval { q: string; tab: string; desde: string; hasta: string; medico: number; empresa: number; evolucion: string; consentimiento: string }
export const FILTROS0: FiltrosEval = { q: '', tab: '', desde: '', hasta: '', medico: 0, empresa: 0, evolucion: '', consentimiento: '' };
export const qs = (o: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v != null).map(([k, v]) => [k, String(v)])).toString();

export interface SubcatEval { id: number; nombre: string; categoria: string; items: number; genera: boolean }
export const CLAVE_SUBCAT = `${B}subcategorias`;
export const subcategorias = () => api<{ lista: SubcatEval[]; puede: boolean }>(CLAVE_SUBCAT, { cache: 'no-store' });
export const ponerSubcat = (id: number, genera: boolean) => api<{ ok: true; msg: string }>(`${B}subcategoria`, { method: 'POST', body: JSON.stringify({ id, genera }) });

export const CLAVE_OPC = `${B}opciones`;
export const opciones = () => api<OpcionesEval>(CLAVE_OPC);
/** El pulso cuenta las pestañas con los filtros (sin la pestaña). */
export const clavePulso = (f: FiltrosEval) => `${B}pulso?${qs({ ...f, tab: '' })}`;
export const pulso = (k: string) => api<PulsoEval>(k);
export const claveLista = (f: FiltrosEval, page: number) => `${B}lista?${qs({ ...f, page })}`;
export const lista = (k: string) => api<PaginaEval>(k);
export const claveLinea = (pid: number) => `${B}linea_tiempo?paciente_id=${pid}`;
export const linea = (k: string) => api<LineaTiempoEval>(k, { cache: 'no-store' });
export const buscarPacientes = (q: string) => api<{ resultados: PacienteBuscaEval[] }>(`${B}pacientes?${qs({ q })}`).then((r) => r.resultados);

export async function enviar<T = { ok: boolean; msg?: string; eliminados?: number }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  refrescar();
  return r;
}
export const refrescar = () => { invalidar(`${B}lista`); invalidar(`${B}pulso`); invalidar(`${B}linea_tiempo`); };

/**
 * Lo que todavía vive en el CRM: el formulario y el PDF (rondas evaluacion-2 y -3), el correo, el ZIP y el envío a
 * empresas (evaluacion-3) y las notas de evolución (su propio módulo). Se abren en otra pestaña.
 */
export const crm = {
  ver: (id: number) => `/evaluacion_medica/${id}`,
  editar: (id: number) => `/evaluacion_medica/${id}/editar`,
  nueva: (pid: number) => `/evaluacion_medica/nueva?paciente_id=${pid}`,
  pdf: (id: number, bajar = false) => urlCrm(`evaluacion-medica-pdf.php?id=${id}${bajar ? '&download=1' : ''}`)!,
  notas: (id: number, nota?: number) => urlCrm(`nota-evolucion.php?evaluacion_id=${id}${nota ? `&id=${nota}` : ''}`)!,
  papelera: urlCrm('papelera.php')!,
  lista: (f: FiltrosEval) => urlCrm(`evaluacion_medica.php?${qs({ tab: f.tab, empresa: f.empresa, medico: f.medico })}`)!,
};
export const abrir = (url: string) => void window.open(url, '_blank', 'noopener');

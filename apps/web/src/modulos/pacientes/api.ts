import type {
  EntradaPaciente, FiltrosPacientes, ListaPacientes, OpcionesPacientes, PacienteBusqueda, PacienteEditar, PulsoPacientes, RapidoPaciente, RespuestaGuardarPaciente,
  RespuestaPacientes, ResultadoDup, StatsPacientes, DatosFicha,
} from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
import { urlCrm } from '@/lib/crm';

/** Llamadas del módulo Pacientes (pacientes-actions.php). */
export const FILTROS_INICIO: FiltrosPacientes = { q: '', chip: '', sexo: '', edad: '', seguro: '', empresa: 0, desde: '', hasta: '', orden: 'recientes', page: 1 };
const qs = (f: FiltrosPacientes) =>
  new URLSearchParams(Object.entries(f).filter(([k, v]) => v !== '' && v !== 0 && !(k === 'orden' && v === 'recientes') && !(k === 'page' && v === 1)).map(([k, v]) => [k, String(v)])).toString();

export const claveLista = (f: FiltrosPacientes) => `/api/pacientes?${qs(f)}`;
export const listar = (f: FiltrosPacientes) => api<ListaPacientes>(claveLista(f));
export const claveStats = (p: string) => `/api/pacientes/stats?periodo=${p}`;
export const stats = (p: string) => api<StatsPacientes>(claveStats(p));
export const pulso = () => api<PulsoPacientes>('/api/pacientes/pulso');
export const CLAVE_OPCIONES = '/api/pacientes/opciones';
export const opciones = () => api<OpcionesPacientes>(CLAVE_OPCIONES);
export const rapido = (id: number) => api<RapidoPaciente>(`/api/pacientes/${id}/rapido`);
export const desactivar = (id: number) => api<RespuestaPacientes>(`/api/pacientes/${id}/desactivar`, { method: 'POST' });
export const papelera = (ids: number[], motivo: string) => api<RespuestaPacientes>('/api/pacientes/papelera', { method: 'POST', body: JSON.stringify({ ids, motivo }) });
export const exportarCsv = (f: FiltrosPacientes) => descargarArchivo(`/api/pacientes/exportar?${qs({ ...f, page: 1 })}`, 'pacientes.csv');

/** Ficha del paciente (pacientes-3). */
export const claveFicha = (id: number) => `/api/pacientes/${id}/ficha`;
export const ficha = (id: number) => api<DatosFicha>(claveFicha(id));

/** Alta y edición (pacientes-2). */
export const crear = (d: EntradaPaciente) => api<RespuestaGuardarPaciente>('/api/pacientes', { method: 'POST', body: JSON.stringify(d) });
export const editar = (id: number, d: EntradaPaciente) => api<RespuestaGuardarPaciente>(`/api/pacientes/${id}`, { method: 'PUT', body: JSON.stringify(d) });
export const datos = (id: number) => api<PacienteEditar>(`/api/pacientes/${id}`);
export const duplicados = (d: Record<string, string | number>) =>
  api<ResultadoDup>(`/api/pacientes/duplicados?${new URLSearchParams(Object.entries(d).filter(([, v]) => v !== '' && v !== 0).map(([k, v]) => [k, String(v)]))}`);
export const buscar = (q: string) => api<PacienteBusqueda[]>(`/api/pacientes/buscar?q=${encodeURIComponent(q)}`);
export const completar = (id: number, d: Record<string, string>) => api<RespuestaPacientes>(`/api/pacientes/${id}/completar`, { method: 'POST', body: JSON.stringify(d) });
export const etiquetas = (id: number, lista: string[]) => api<RespuestaPacientes>(`/api/pacientes/${id}/etiquetas`, { method: 'POST', body: JSON.stringify({ etiquetas: lista }) });
export const vincularCita = (citaId: number, pacienteId: number) => api<RespuestaPacientes>('/api/pacientes/vincular-cita', { method: 'POST', body: JSON.stringify({ citaId, pacienteId }) });

const HCAMPO: Record<string, string> = { saldo: 'con_saldo', estudio: 'con_estudio', cert: 'con_cert', receta: 'con_receta', nuevos: 'nuevos', sin_hc: 'sin_hc', con_hc: 'con_hc' };

/**
 * Pantallas que todavía están en el CRM actual (se abren allá hasta su ronda): expediente (pacientes-3),
 * carnet y PDF masivo (pacientes-4), historia clínica, evaluación, agenda y la papelera general.
 */
export const enCrm = {
  certificado: (id: number) => urlCrm(`certificados.php?modo=nuevo&paciente_id=${id}`)!,
  factura: (id: number) => urlCrm(`facturacion.php?modo=nueva&paciente_id=${id}`)!,
  carnet: (id: number) => urlCrm(`pacientes-carnet.php?id=${id}`)!,
  hc: (id: number, nueva = false) => urlCrm(`historia-clinica.php?${nueva ? 'modo=nueva&' : ''}paciente_id=${id}`)!,
  evaluacion: (id: number) => urlCrm(`evaluacion-medica.php?paciente_id=${id}`)!,
  agendar: (id: number) => urlCrm(`agenda.php?paciente_id=${id}`)!,
  papelera: () => urlCrm('papelera.php?modulo=pacientes')!,
  /** ZIP con las historias clínicas: de los seleccionados o del filtro actual (búsqueda y chip, como el CRM). */
  hcMasivo: (sel: number[] | { q: string; chip: string }) =>
    urlCrm(`pacientes-pdf-masivo.php?${Array.isArray(sel) ? `ids=${sel.join(',')}` : new URLSearchParams({ todos: '1', ...(sel.q ? { q: sel.q } : {}), ...(HCAMPO[sel.chip] ? { filtro: HCAMPO[sel.chip]! } : {}) })}`)!,
};

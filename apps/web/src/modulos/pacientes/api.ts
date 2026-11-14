import type {
  EntradaPaciente, FiltrosPacientes, ListaPacientes, OpcionesPacientes, PacienteBusqueda, PacienteEditar, PulsoPacientes, RapidoPaciente, RespuestaGuardarPaciente,
  RespuestaPacientes, ResultadoDup, StatsPacientes, DatosFicha,
} from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
import { urlCrm } from '@/lib/crm';
import { rutaHcPaciente } from '../historia/rutas';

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

/**
 * Pantallas que todavía están en el CRM actual (se abren allá hasta su ronda): historia clínica, evaluación, agenda,
 * certificados, facturación y la papelera general.
 */
export const enCrm = {
  certificado: (id: number) => urlCrm(`certificados.php?modo=nuevo&paciente_id=${id}`)!,
  factura: (id: number) => urlCrm(`facturacion.php?modo=nueva&paciente_id=${id}`)!,
  evaluacion: (id: number) => urlCrm(`evaluacion-medica.php?paciente_id=${id}`)!,
  agendar: (id: number) => urlCrm(`agenda.php?paciente_id=${id}`)!,
  papelera: () => urlCrm('papelera.php?modulo=pacientes')!,
};

/** Historia clínica del paciente (ya migrada): la abre, o con `nueva` la crea / inicia la consulta. */
export const rutaHistoria = (id: number, nueva = false) => rutaHcPaciente(id, { nueva });

/** Carnet con QR para imprimir (pacientes-4): uno o varios pacientes, en una pestaña aparte fuera del marco. */
export const rutaCarnet = (ids: number | number[]) => `/pacientes/carnet?ids=${[ids].flat().join(',')}`;

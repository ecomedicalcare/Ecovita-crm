import type {
  EntradaPaciente, FiltrosPacientes, ListaPacientes, OpcionesPacientes, PacienteBusqueda, PacienteEditar, PulsoPacientes, RapidoPaciente, RespuestaGuardarPaciente,
  RespuestaPacientes, ResultadoDup, StatsPacientes, DatosFicha,
} from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
import { rutaHcPaciente } from '../historia/rutas';

/** Llamadas del módulo Pacientes. */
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
/** Solo superadmin: borra para siempre un paciente de prueba y todo lo suyo (pide la contraseña; nunca lo fiscal ni lo firmado). */
export const borrarPrueba = (id: number, nombre: string) =>
  api<{ ok: boolean; msg: string }>('/api/papelera/borrar_paciente_prueba', { method: 'POST', body: JSON.stringify({ id, nombre }) });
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
 * Accesos del paciente a otros módulos, todos en Ecognia (auditoría etapa 0 H1). La papelera vieja del CRM ya no se
 * abre: la nueva se hace desde cero (docs/plan-papelera.md).
 */
export const enCrm = {
  certificado: (id: number) => `/certificados?nuevo=1&pid=${id}`,
  factura: (id: number) => `/ventas/nueva?paciente=${id}`,
  evaluacion: (id: number) => `/evaluacion_medica/nueva?paciente_id=${id}`,
  agendar: (id: number) => `/agenda?paciente_id=${id}`,
};

/** Historia clínica del paciente (ya migrada): la abre, o con `nueva` la crea / inicia la consulta. */
export const rutaHistoria = (id: number, nueva = false) => rutaHcPaciente(id, { nueva });

/** Carnet con QR para imprimir (pacientes-4): uno o varios pacientes, en una pestaña aparte fuera del marco. */
export const rutaCarnet = (ids: number | number[]) => `/pacientes/carnet?ids=${[ids].flat().join(',')}`;

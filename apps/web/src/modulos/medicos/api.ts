import type {
  CitaMedico, ConsultaMedico, DiaMedico, EntradaMedico, Especialidad, Horario, ListaMedicos, Medico, OpcionesMedicos, PacienteMedico, PaginaMedicos,
  RespuestaMedicos, ResumenMedicos, UsuarioVinculable, VistaMedicos,
} from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { rutaExp, rutaHc, rutaHcPaciente } from '../historia/rutas';

/** Llamadas del módulo Médicos. */
export const CLAVE_OPCIONES = '/api/medicos/opciones';
export const opciones = () => api<OpcionesMedicos>(CLAVE_OPCIONES);
export interface FiltrosDir { vista: VistaMedicos; q: string; esp: number }
export const FILTROS_DIR: FiltrosDir = { vista: 'activos', q: '', esp: 0 };
export const claveLista = (f: FiltrosDir) => `/api/medicos?${new URLSearchParams({ vista: f.vista, ...(f.q ? { q: f.q } : {}), ...(f.esp ? { esp: String(f.esp) } : {}) })}`;
export const listar = (f: FiltrosDir) => api<ListaMedicos>(claveLista(f));
export const CLAVE_RESUMEN = '/api/medicos/resumen';
export const resumen = () => api<ResumenMedicos>(CLAVE_RESUMEN);
export const claveMedico = (id: number) => `/api/medicos/${id}`;
export const medico = (id: number) => api<Medico>(claveMedico(id));
export const claveDia = (id: number) => `/api/medicos/${id}/dia`;
export const dia = (id: number) => api<DiaMedico>(claveDia(id));
export const clavePacientes = (id: number, q: string, page: number) => `/api/medicos/${id}/pacientes?${new URLSearchParams({ q, page: String(page) })}`;
export const pacientes = (id: number, q: string, page: number) => api<PaginaMedicos<PacienteMedico>>(clavePacientes(id, q, page));
export const claveConsultas = (id: number, periodo: string, estado: string, page: number) => `/api/medicos/${id}/consultas?${new URLSearchParams({ periodo, estado, page: String(page) })}`;
export const consultas = (id: number, periodo: string, estado: string, page: number) => api<PaginaMedicos<ConsultaMedico>>(claveConsultas(id, periodo, estado, page));
export const claveAgenda = (id: number) => `/api/medicos/${id}/agenda`;
export const agenda = (id: number) => api<CitaMedico[]>(claveAgenda(id));
export const usuarios = (actual: number) => api<UsuarioVinculable[]>(`/api/medicos/usuarios?actual=${actual}`);
export const especialidades = () => api<Especialidad[]>('/api/medicos/especialidades');

const json = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
export const crear = (d: EntradaMedico) => api<RespuestaMedicos>('/api/medicos', json('POST', d));
export const editar = (id: number, d: EntradaMedico) => api<RespuestaMedicos>(`/api/medicos/${id}`, json('PUT', d));
export const guardarHorario = (id: number, horarios: Horario[]) => api<RespuestaMedicos>(`/api/medicos/${id}/horario`, json('PUT', { horarios }));
export const alternarActivo = (id: number) => api<RespuestaMedicos>(`/api/medicos/${id}/activo`, json('POST'));
export const aPapelera = (id: number, motivo: string) => api<RespuestaMedicos>(`/api/medicos/${id}/papelera`, json('POST', { motivo }));
export const selloForma = (id: number, forma: string) => api<RespuestaMedicos>(`/api/medicos/${id}/sello`, json('PUT', { forma }));
export const guardarEspecialidad = (id: number, d: Partial<Especialidad>) =>
  api<RespuestaMedicos>(id ? `/api/medicos/especialidades/${id}` : '/api/medicos/especialidades', json(id ? 'PUT' : 'POST', d));
export const eliminarEspecialidad = (id: number) => api<RespuestaMedicos>(`/api/medicos/especialidades/${id}`, json('DELETE'));

/** Tras guardar algo: la lista, el pulso, la ficha, Mi perfil y Usuarios vuelven a leerse (el vínculo se ve en los tres). */
export function refrescar(id?: number) {
  invalidar('/api/medicos');
  invalidar('/api/perfil');
  invalidar('/api/usuarios');
  if (id) invalidar(claveMedico(id));
}

/** Tras mandar a la papelera: todo menos la ficha borrada (pedirla otra vez daría 404 antes de salir). */
export function refrescarSinFicha(id: number) {
  invalidar('/api/medicos', claveMedico(id));
  invalidar('/api/perfil');
  invalidar('/api/usuarios');
}

/** Rutas de Ecognia que abre la ficha del médico (agenda, evaluaciones, notas e Historia clínica). */
export const enCrm = {
  // Historia clínica ya migrada: rutas de la app
  hc: (hcId: number | null, pid?: number | null) => rutaHc(hcId, pid ?? 0),
  atender: (pid: number, cita: number) => rutaHcPaciente(pid, { nueva: true, cita }),
  consulta: (hcId: number, consulta: number) => rutaExp(hcId, { consulta }),
  continuar: (hcId: number, consulta: number) => rutaExp(hcId, { editar: consulta }),
  misHistorias: () => '/historia-clinica?vista=mios',
  agenda: (cita?: number) => (cita ? `/agenda?cita=${cita}` : '/agenda'),
  evaluacion: (id: number) => `/evaluacion_medica/${id}/editar`,
  nota: (id: number) => `/notas-evolucion/${id}`,
  evaluaciones: (q = '') => `/evaluacion_medica${q}`,
};
/** ag-1c: ausencias del médico (días en que no atiende). */
export const claveAusencias = (id: number) => `/api/medicos/${id}/ausencias`;
export const ausencias = (id: number) => api<import('@ecovita/shared').AusenciaMedico[]>(claveAusencias(id), { cache: 'no-store' });
export const agregarAusencia = (id: number, a: { desde: string; hasta: string; motivo: string }) =>
  api<{ success: true; mensaje: string; citas: number }>(claveAusencias(id), json('POST', a));
export const quitarAusencia = (id: number, ausencia: number) => api<{ success: true; mensaje: string }>(`${claveAusencias(id)}?ausencia=${ausencia}`, { method: 'DELETE' });
/** Quién emite a nombre del médico (1-ene-2027). */
export const claveAutorizados = (id: number) => `/api/medicos/${id}/autorizados`;
export const autorizados = (id: number) => api<import('@ecovita/shared').AutorizadosMedico>(claveAutorizados(id));
const trasAutorizar = (id: number) => { invalidar(claveAutorizados(id)); invalidar('/api/docmed/opciones'); };
export const autorizar = (id: number, usuario: number) =>
  api<{ success: true; mensaje: string }>(claveAutorizados(id), json('POST', { usuario_id: usuario })).then((r) => { trasAutorizar(id); return r; });
export const desautorizar = (id: number, usuario: number) =>
  api<{ success: true; mensaje: string }>(`${claveAutorizados(id)}?usuario=${usuario}`, { method: 'DELETE' }).then((r) => { trasAutorizar(id); return r; });
/** lim-5: subir (b64) o quitar ('') la foto, la firma o el sello del médico. */
export async function imagenMedico(id: number, tipo: 'foto' | 'firma' | 'sello', b64: string) {
  const r = await api<{ success: true; mensaje: string }>(`/api/medicos/${id}/imagen`, json('PUT', { tipo, b64 }));
  refrescar(id);
  return r;
}

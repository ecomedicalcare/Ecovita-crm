import type { FirmaConsultaHc, VacunaCatalogo } from '@ecovita/shared';
import type {
  DetalleConsultaHistoria, ExpedienteHc, ListaHc, OpcionesHc, PacienteHcBusqueda, RespuestaHcMasivo, ResumenHc,
} from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de Historia clínica (historia-clinica-actions.php → /api/historia/:accion). */
export interface FiltrosHc { filtro: string; q: string; medico: number; orden: string; p: number }
export const FILTROS_INICIO: FiltrosHc = { filtro: 'todos', q: '', medico: 0, orden: 'reciente', p: 1 };
const B = '/api/historia/';
const qs = (o: Record<string, string | number>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0).map(([k, v]) => [k, String(v)])).toString();

export const CLAVE_OPCIONES = `${B}opciones`;
export const opciones = () => api<OpcionesHc>(CLAVE_OPCIONES);
export const CLAVE_RESUMEN = `${B}resumen`;
export const resumen = () => api<ResumenHc>(CLAVE_RESUMEN);
export const claveLista = (f: FiltrosHc) => `${B}listar?${qs({ ...f })}`;
export const listar = (f: FiltrosHc) => api<ListaHc>(claveLista(f));
export const claveExp = (id: number) => `${B}expediente?id=${id}`;
export const expediente = (id: number) => api<ExpedienteHc>(claveExp(id));
export const claveConsulta = (id: number) => `${B}consulta?id=${id}`;
export const consulta = (id: number) => api<DetalleConsultaHistoria>(claveConsulta(id));

export const pacientes = (q: string, id = 0) => api<{ rows: PacienteHcBusqueda[] }>(`${B}pacientes?${qs({ q, id })}`).then((r) => r.rows);
export interface Cie10 { codigo: string; nombre: string; veces: number; fuente: 'centro' | 'cie10' }
export const cie10 = (q: string) => api<{ rows: Cie10[] }>(`${B}cie10?${qs({ q })}`).then((r) => r.rows);
export interface MedCatalogo {
  id: number; nombre_comercial: string; principio_activo: string | null; concentracion: string | null; forma_farmaceutica: string | null;
  dosis_usual: string | null; es_controlado: boolean; via_usual: string | null; frecuencia_usual: string | null; duracion_usual: string | null;
}
export const meds = (q: string) => api<{ rows: MedCatalogo[] }>(`${B}meds?${qs({ q })}`).then((r) => r.rows);
export interface CitaPaciente { id: number; fecha: string; estado: string; estudio: string | null; medico: string; medico_id: number | null; consulta_id: number | null }
export const citasPaciente = (pid: number) => api<{ rows: CitaPaciente[] }>(`${B}citas_paciente?${qs({ paciente_id: pid })}`).then((r) => r.rows);

export interface Resp { ok: true; id?: number; msg?: string; [k: string]: unknown }
/** Escritura: al terminar se refrescan la historia (lista, pulso y expediente), Pacientes y, si tocó una consulta, la bandeja del Consultorio y la Agenda. */
export async function enviar<T extends Resp = Resp>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  invalidar(B);
  invalidar('/api/pacientes');
  if (accion.startsWith('consulta_')) for (const p of ['/api/consultorio/bandeja', '/api/agenda/']) invalidar(p);
  return r;
}

/** PDF del expediente (o de una sola consulta) con los datos de impresión de Pacientes › Exportar HC. */
export async function pdf(pid: number, consultaId?: number) {
  const [d, { default: pdfMake }, vfsMod, { documentoHc }, f] = await Promise.all([
    api<RespuestaHcMasivo>('/api/pacientes/hc-masivo', { method: 'POST', body: JSON.stringify({ ids: [pid] }) }),
    import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts'), import('../pacientes/hc-zip/pdf'),
    // Una sola consulta: firma y sello del médico al pie (Configuraciones › Historia Clínica)
    consultaId ? api<{ firma: FirmaConsultaHc | null }>(`/api/historia/firma_consulta?id=${consultaId}`).catch(() => ({ firma: null })) : Promise.resolve({ firma: null }),
  ]);
  const e = d.expedientes[0];
  if (!e) throw new Error('Este paciente todavía no tiene historia clínica.');
  if (consultaId) {
    e.consultas = e.consultas.filter((c) => c.id === consultaId);
    if (!e.consultas.length) throw new Error('La consulta todavía es un borrador: ciérrala para imprimirla.');
  }
  const m = vfsMod as unknown as { default?: unknown; vfs?: Record<string, string>; pdfMake?: { vfs: Record<string, string> } };
  const vfs = (m.pdfMake?.vfs ?? m.vfs ?? m.default ?? m) as Record<string, string>;
  const n = new Date();
  const dos = (x: number) => String(x).padStart(2, '0');
  const hoy = `${dos(n.getDate())}/${dos(n.getMonth() + 1)}/${n.getFullYear()}`;
  const ahora = `${hoy} ${dos(n.getHours() % 12 || 12)}:${dos(n.getMinutes())} ${n.getHours() < 12 ? 'a. m.' : 'p. m.'}`;
  pdfMake.createPdf(documentoHc(e, d.centro, d.usuario, hoy, ahora, f.firma), undefined, undefined, vfs).open();
}

/** Accesos a otros módulos desde la Historia clínica: todos ya están en Ecognia (auditoría etapa 0 H4). */
export const enCrm = {
  // La Agenda ya está en Ecognia (agenda-6c): enlaces directos a la cita o a «Nueva cita» con el paciente puesto
  agendar: (pid: number, fecha?: string | null, medico?: number | null) => `/agenda?paciente_id=${pid}${fecha ? `&fecha=${fecha}` : ''}${medico ? `&medico=${medico}` : ''}`,
  cita: (id: number) => `/agenda?cita=${id}`,
  agenda: () => '/agenda',
  // Recetas y Órdenes ya están en Ecognia (docmed-1b): mismos enlaces que indicaciones.php
  receta: (pid: number, o: { consulta?: number; hc?: number } = {}) =>
    `/recetas?nueva=receta&pid=${pid}${o.consulta ? `&hc_consulta=${o.consulta}` : ''}${o.hc ? `&hc=${o.hc}` : ''}`,
  orden: (pid: number, consulta?: number) => `/ordenes?nueva=1&pid=${pid}${consulta ? `&hc_consulta=${consulta}` : ''}`,
  // Certificados ya están en Ecognia (certificados-1)
  certificadoNuevo: (pid: number) => `/certificados?nuevo=1&pid=${pid}`,
  indicacion: (id: number) => `/recetas?modo=ver&id=${id}`,
  certificado: (id: number) => `/certificados/${id}`,
  certificadoPdf: (id: number) => `/certificados/${id}?pdf=1`,
  estudio: (id: number) => `/pacs/${id}`,
};

/** Catálogo de vacunas (pestaña Vacunas): las activas para sugerir; con ?todas=1, también las inactivas (para editarlo). */
export const claveVacunas = (todas = false) => `${B}vacunas_catalogo${todas ? '?todas=1' : ''}`;
export const vacunasCatalogo = (k: string) => api<{ rows: VacunaCatalogo[]; editar: boolean }>(k);

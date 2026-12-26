import type { ConsultaHistoria, MedConsulta } from './historia.js';

/** Tipos de las respuestas de la API de Historia clínica (mismos datos que historia-clinica-actions.php). */
export interface ResumenHc {
  kpi: {
    expedientes: number; nuevos30: number; hoy: number; semana: number; mes: number; mis_borradores: number; borradores: number; mias_hoy: number;
    prox7: number; vencidos: number; alergias: number;
  };
  serie: { d: string; t: number; m: number }[];
  dx: { c: string | null; n: string; v: number }[];
  medico: { id: number; nombre: string } | null;
}
export interface FilaHc {
  hc_id: number; pid: number; expediente: string; codigo: string | null; nombre: string; apellido: string; sexo: string | null; edad: string;
  documento: string; telefono: string | null; foto: string | null; tipo_sangre: string; seguro: string | null; n_consultas: number;
  n_borradores: number; n_alergias: number; n_meds: number; alergia_max: string | null;
  ultima: { id: number; fecha: string; cie10: string | null; dx: string | null; estado: string; tipo: string; medico: string } | null;
  proximo_control: string | null; control_vencido: boolean; cronicas: string[]; creada: string;
}
export interface ListaHc { rows: FilaHc[]; total: number; page: number; pages: number; desde_n: number; hasta_n: number; conteos: Record<string, number> }
export interface PacienteHcBusqueda {
  id: number; codigo: string | null; nombre: string; apellido: string; sexo: string | null; documento: string; edad: string; telefono: string | null;
  email: string | null; direccion: string | null; hc_id: number | null; expediente: string | null; foto?: string | null;
}
export interface MedicoHc { id: number; nombre: string; apellido: string; especialidad: string | null }

export interface AlergiaHc { id: number; tipo: string; agente: string; reaccion: string | null; severidad: string; confirmada: boolean; fecha_deteccion: string | null; notas: string | null }
export interface VacunaHc { id: number; nombre_vacuna: string; dosis: string | null; fecha_aplicacion: string; proximo_refuerzo: string | null; lote: string | null; administrada_en: string | null; notas: string | null }
export interface TratamientoHc extends MedConsulta {
  id: number; consulta_id: number | null; activo: boolean; fecha_inicio: string | null; fecha_fin: string | null; motivo_fin: string | null;
  c_fecha: string | null; c_dx: string | null;
}
/** Una toma de signos vitales, venga de donde venga (fcu-5). */
export interface SerieSigno { fecha: string; origen: 'consulta' | 'nota' | 'evaluacion' | 'certificado'; sistolica: number | null; diastolica: number | null; peso: number | null }
export interface ExpedienteHc {
  hc: {
    id: number; paciente_id: number; numero_expediente: string; tipo_sangre: string | null; estado_civil: string | null; ocupacion: string | null;
    nivel_educativo: string | null; religion: string | null; seguro_medico: string | null; numero_poliza: string | null; observaciones: string | null;
    contacto_nombre: string | null; contacto_telefono: string | null; contacto_parentesco: string | null; acompanante: string | null;
    medico_ref_id: number | null; created_at: string; no_aplica: string[];
  };
  paciente: {
    id: number; codigo: string | null; nombre: string; apellido: string; sexo: string | null; cedula: string | null; pasaporte: string | null;
    fecha_nacimiento: string | null; nacionalidad: string | null; telefono: string | null; telefono2: string | null; email: string | null;
    direccion: string | null; foto: string | null; edad: string; edad_n: number | null;
  };
  antecedentes: (Record<string, unknown> & { updated_at?: string | null }) | null;
  familiares: (Record<string, unknown> & { parentescos?: Record<string, string> }) | null;
  alergias: AlergiaHc[]; vacunas: VacunaHc[]; tratamientos: TratamientoHc[]; consultas: ConsultaHistoria[];
  /** fcu-5: presión y peso de todas las tomas firmadas del paciente (vista clinico.v_signos_vitales), de la más vieja a la última. */
  serie_signos?: SerieSigno[];
  problemas: { cie10: string | null; nombre: string; veces: number; primera: string; ultima: string; tipo: string | null }[];
  cronicas: string[];
  documentos: Record<string, Record<string, unknown>[]>;
  medico_ref: MedicoHc | null;
  puede: { editar: boolean; consultar: boolean; admin: boolean };
}
export interface DetalleConsultaHistoria {
  consulta: ConsultaHistoria; anterior: ConsultaHistoria | null; tratamientos: (MedConsulta & { id: number })[];
  adendas: { id: number; texto: string; autor_nombre: string | null; created_at: string }[];
  cita: { id: number; fecha: string; estado: string; estudio: string | null } | null;
  /** Marca del último guardado: se devuelve al guardar para no pisar lo que otra pestaña guardó después. */
  version: string;
}
export interface OpcionesHc {
  medico: { id: number; nombre: string } | null; medicos: MedicoHc[]; sangre: string[]; formatoExpediente: string;
  opc: { autosave_seg: number; peso_unidad: 'kg' | 'lb'; alerta_alergias: boolean; notas_privadas: boolean; requiere_dx: boolean };
  perm: { crear: boolean; editar: boolean; consultar: boolean; admin: boolean; pacientes: boolean; agenda: boolean; agendar: boolean; indicar: boolean };
  hoy: string;
}
export type RespuestaHc = { ok: true; id?: number; msg?: string; [k: string]: unknown } | { ok: false; error: string; falta?: string[] };

/** Catálogo de vacunas editable (clinico.vacunas_catalogo, migración 019). refuerzo_meses: lo define el centro (puede faltar). */
export interface VacunaCatalogo {
  id: number; nombre: string; previene: string | null; dosis: string | null; refuerzo_meses: number | null; notas: string | null; orden: number; activo: boolean;
}

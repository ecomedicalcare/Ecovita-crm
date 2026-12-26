import type { MedicoCert, PacienteCert } from './certificados.js';
import type { DetalleConsultaHistoria, ExpedienteHc, OpcionesHc } from './historia.js';

/** Consultorio (docs/plan-consultorio.md): la bandeja del médico y su pantalla de consulta. Cada médico ve solo lo suyo. */
export type PestanaConsultorio = 'atender' | 'consulta' | 'seguimiento' | 'finalizadas';
export type EstadoConsultorio = 'atencion' | 'sala' | 'confirmada' | 'pendiente' | 'borrador' | 'vencido' | 'proximo' | 'finalizada';

export interface FilaConsultorio {
  cita_id: number | null; consulta_id: number | null; paciente_id: number | null; hc_id: number | null;
  nombre: string; edad: string; sexo: string | null; expediente: string | null; telefono: string | null; alergias: string[];
  motivo: string | null; tipo: string | null; medico_id: number | null; medico: string | null;
  /** 'AAAA-MM-DD HH:MM:SS' de la cita, de la consulta o del control (este, sin hora). */
  fecha: string; estado: EstadoConsultorio;
  /** Por atender: minutos desde la llegada. Finalizadas: minutos que duró. */
  minutos: number | null;
  sin_pagar: boolean;
  /** En consulta: lo que falta para finalizar («motivo», «diagnóstico»). */
  falta: string[];
  /** En consulta: hora del último guardado. */
  guardada: string | null;
  /** Seguimiento: días hasta el control (negativo = vencido). */
  dias: number | null;
}
export interface BandejaConsultorio {
  hoy: string; fecha: string;
  /** null = todos los médicos (solo el superadmin). */
  medico_id: number | null;
  /** El usuario no está unido a la ficha de un médico: no hay nada suyo que mostrar. */
  sin_medico: boolean;
  /** Solo para el superadmin: puede ver la bandeja de cualquiera. */
  medicos: { id: number; nombre: string }[];
  filas: Record<PestanaConsultorio, FilaConsultorio[]>;
  siguiente: { cita_id: number; nombre: string } | null;
  puede: { atender: boolean; agendar: boolean };
}
export interface ConsultaConsultorio {
  /** Marca del último guardado: vuelve con cada escritura para no pisar lo que se guardó en otra pestaña. */
  version: string;
  detalle: DetalleConsultaHistoria; expediente: ExpedienteHc; op: OpcionesHc;
  puede: { atender: boolean; editar: boolean };
}
/** con-4: un documento emitido desde la consulta. */
export interface DocConsulta { clase: 'indicacion' | 'certificado' | 'evaluacion'; tipo: string; id: number; numero: string; titulo: string; icono: string; fecha: string; estado: string; editar: boolean; imprimir: boolean }
export interface DocumentosConsulta {
  items: DocConsulta[];
  /** Lo que ya trae puesto un documento nuevo. `llegada` sale de la Agenda. */
  medico: MedicoCert | null; paciente: PacienteCert; fecha: string; llegada: string | null;
  puede: { indicaciones: boolean; certificados: boolean; /** Abrir la evaluación ocupacional de la consulta (fcu-3b). */ evaluaciones: boolean };
}
export interface RespuestaEvalConsulta { ok: true; id: number; nueva: boolean; msg: string }
export interface RespuestaAtender { ok: true; id: number; nueva: boolean; msg: string }
export interface RespuestaFinalizar {
  ok: true; id: number; avisos: string[]; msg: string;
  /** La consulta quedó finalizada, pero la cita sigue abierta (p. ej. falta su factura): por qué. */
  cita_aviso: string | null;
  siguiente: { cita_id: number; nombre: string } | null;
}

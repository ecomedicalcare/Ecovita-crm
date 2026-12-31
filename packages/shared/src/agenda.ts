import type { ListaTareas } from './tareas.js';
import type { LineaVascular } from './pacs/mapeo-pareo.js';
/**
 * Agenda (api-agenda.php del CRM): citas con sus estudios, médico, cobro y flujo de la sala de espera
 * (llegada → atención, turno T-05). Estados y vistas iguales a los del CRM.
 */
export const ESTADOS_CITA: Record<string, [string, string, string]> = {
  pendiente: ['Pendiente', 'clock', '#f59e0b'], confirmada: ['Confirmada', 'circle-check', '#3b82f6'], completada: ['Completada', 'flag', '#10b981'],
  cancelada: ['Cancelada', 'circle-x', '#94a3b8'], no_show: ['No se presentó', 'ban', '#ef4444'],
};
/** Estado visible (incluye los de la sala): en sala y en atención salen de las horas de llegada / atención. */
export type EstadoVisible = 'pendiente' | 'confirmada' | 'en-sala' | 'en-atencion' | 'completada' | 'cancelada' | 'no_show';
export const ESTADOS_VISIBLES: Record<EstadoVisible, [string, string]> = {
  pendiente: ['Pendiente', '#f59e0b'], confirmada: ['Confirmada', '#3b82f6'], 'en-sala': ['En sala', '#8b5cf6'], 'en-atencion': ['En atención', '#06b6d4'],
  completada: ['Completada', '#10b981'], cancelada: ['Cancelada', '#94a3b8'], no_show: ['No se presentó', '#ef4444'],
};
/** Por dónde entró la cita (agenda.citas.canal) y cómo se nombra en el Resumen. */
export const CANALES_CITA = {
  admin: 'Personal en el CRM', conversaciones: 'Desde Conversaciones', eco: 'Eco (asistente)', web: 'Reserva en línea',
  recepcionista: 'Recepcionista en línea', serie: 'Citas que se repiten', jornada: 'Jornadas de empresas', pos: 'Punto de venta',
} as const;
export type CanalCita = keyof typeof CANALES_CITA;
export const VISTAS_AGENDA = ['day', 'week', 'month', 'year', 'list', 'medicos', 'sala'] as const;
export type VistaAgenda = (typeof VISTAS_AGENDA)[number];

/** `costo` es el neto del estudio; con descuento propio, `costo_bruto` es el precio antes del descuento. */
export interface EstudioCita {
  item_id: number | null; estudio: string; costo: number; medico_id: number | null; medico_nombre: string | null; duracion_minutos: number;
  costo_bruto?: number | null; descuento_tipo?: 'porcentaje' | 'monto' | null; descuento_valor?: number | null;
  /** fin-9a: lo que cubre la ARS de este estudio. */ cobertura?: number;
}
export interface CitaAgenda {
  id: number; nombre: string; estudio: string | null; estudios: EstudioCita[]; email: string | null; telefono: string | null;
  /** 'AAAA-MM-DD HH:MM:SS' (hora de Santo Domingo) */
  fecha: string; hora: string | null; estado: string; notas: string | null; origen: string | null; urgente: boolean;
  /** Quién agenda: por dónde entró y qué usuario la creó (null en las de la web o si no se sabe). */
  canal?: CanalCita; creado_por_nombre?: string | null;
  item_id: number | null; costo_original: number | null; descuento_tipo: string | null; descuento_valor: number | null; descuento_motivo: string | null;
  costo_final: number | null; cedula_pasaporte: string | null; medico_id: number | null; medico_nombre: string | null; paciente_id: number | null;
  metodo_pago_nombre: string | null; cuenta_destino_nombre: string | null; asiento_id: number | null;
  /** fin-9a · Seguro (ARS): `costo_final` es lo que paga el paciente; `cobertura`, lo que cubre la ARS. */
  ars_id: number | null; ars_nombre: string | null; ars_afiliado: string | null; ars_autorizacion: string | null; ars_plan: string | null; cobertura: number;
  /** ag-1d: la serie de citas repetidas y el número de esta. */ serie_id?: number | null; serie_n?: number | null;
  metodo_pago_id: number | null; cuenta_destino_tipo: 'caja' | 'banco' | null; caja_destino_id: number | null; banco_destino_id: number | null;
  pagado: boolean; pagado_at: string | null; monto_pagado: number | null; hora_llegada: string | null; hora_inicio_atencion: string | null;
  turno: string | null; llamados: number; duracion: number; duracion_manual: number | null; imagen_receta: string | null; mensaje_contacto: string | null;
  fecha_registro: string | null; ultimo_recordatorio: string | null;
}
export interface EventosAgenda { citas: CitaAgenda[]; festivos: Record<string, string>; desde: string; hasta: string }
export interface DetalleCita {
  cita: CitaAgenda & {
    direccion: string | null; fecha_nacimiento: string | null; sexo: string | null; nacionalidad: string | null; edad: number | null;
    pagado_por_nombre: string | null; asiento_numero: string | null; hc_id: number | null; paciente_codigo: string | null;
  };
  logs: { tipo: string; canal: string; fecha_envio: string; estado?: string | null; error?: string | null }[];
  /** ag-3: factura, NCF, notas de crédito, sala o equipo, quién agendó y lo clínico. */ extras?: ExtrasCita;
  historial: { accion: string; estado_anterior: string | null; estado_nuevo: string | null; comentario: string | null; fecha: string; usuario: string | null }[];
}
export interface MedicoAgenda { id: number; nombre: string; apellido: string; sexo: string | null; especialidad: string | null; titulo: string; horario: { dia: number; inicio: string; fin: string }[] }
export interface HorarioDia { dia_semana: number; activo: boolean; hora_inicio: string | null; hora_fin: string | null; pausa_inicio: string | null; pausa_fin: string | null; max_citas_dia: number | null }
export interface OpcionesAgenda {
  hoy: string; duracion: number; slot: number; extraPorEstudio: number;
  medicos: MedicoAgenda[]; horarios: HorarioDia[]; ars: { id: number; nombre: string }[]; estudios: { id: number; nombre: string; duracion_minutos: number; precio: number | null; recurso_id?: number | null; /** map-6b */ vascular?: Omit<LineaVascular, 'id' | 'cant'> }[];
  perm: { ver: boolean; crear: boolean; editar: boolean; eliminar: boolean; cambiarEstado: boolean; anularCobro: boolean; sobrecupo: boolean; precios: boolean; recordatorio: boolean; configurar: boolean; hc: boolean; pacientes: boolean; tareas: boolean; corregirCobro: boolean };
  medico: { id: number } | null;
}
export interface KpisAgenda {
  citas_hoy: number; hoy: { pendientes: number; confirmadas: number; completadas: number; en_sala: number; en_atencion: number };
  no_show_count: number; canceladas_count: number; canceladas_mes_anterior: number; tasa_inasistencia: number | null;
  ingreso_promedio: number | null; ingreso_citas: number; estudio_top: { nombre: string; n: number } | null;
  /** La próxima cita de hoy por atender (para la franja). */
  sigue: CitaAgenda | null;
}
export interface AnioAgenda { year: number; dias: Record<string, { total: number; pendientes: number; confirmadas: number; completadas: number; canceladas: number }>; festivos: Record<string, string> }

/** Estado visible de una cita (con la sala de espera). */
export function estadoVisible(c: Pick<CitaAgenda, 'estado' | 'hora_llegada' | 'hora_inicio_atencion'>): EstadoVisible {
  if (['pendiente', 'confirmada'].includes(c.estado)) {
    if (c.hora_inicio_atencion) return 'en-atencion';
    if (c.hora_llegada) return 'en-sala';
  }
  return (c.estado in ESTADOS_VISIBLES ? c.estado : 'pendiente') as EstadoVisible;
}

/** Resumen de un rango (año, mes, semana o día): estados, facturado, cobros por método, pendiente y lo más rentable. */
export interface ResumenAgenda extends ResumenAgendaSeries {
  /** Tanda L: horas del horario de cada médico en el período frente a las de sus citas (sin canceladas ni «no vino»). */
  ocupacion: { id: number; nombre: string; disponibles_min: number; agendadas_min: number }[];
  /** Meta de citas por día (0 = sin meta) y si quien mira puede cambiarla. */
  meta_dia: number;
  puede_meta: boolean;
  desde: string; hasta: string;
  /** false sin «Ver facturas»: los montos llegan en 0 y la web no los muestra. */
  montos: boolean;
  /** Citas agendadas desde la página web y creadas por el personal (CRM), como el dashboard del CRM. */
  por_origen: { web: number; admin: number };
  /** Quién agenda (Carlos, 30-dic-2026): citas por canal y, con «Ver estadísticas», por persona. */
  quien: { canales: { canal: CanalCita; n: number }[]; personas: { id: number; nombre: string; rol: string; n: number }[] | null };
  por_estado: { pendiente: number; confirmada: number; completada: number; cancelada: number; no_show: number };
  facturado: number; citas_con_costo: number; promedio: number; cobrado: number; cobradas: number; pendiente_cobro: number; por_cobrar: number; perdido: number;
  por_metodo: { metodo: string; n: number; total: number }[];
  estudios: { nombre: string; n: number; ingreso: number }[];
  estudio_frecuente: { nombre: string; n: number } | null;
  medico_top: { nombre: string; n: number; ingreso: number } | null;
}

/** Lo que el panel «Resumen» suma a ResumenAgenda (auditoría de la Agenda, 29-dic-2026): serie, comparación y más. */
export interface ResumenAgendaSeries {
  /** Cada barra es una hora (un día), un día (hasta 62) o un mes. `previo` es el mismo punto del período anterior. */
  paso: 'hora' | 'dia' | 'mes';
  serie: { i: number; n: number; perdidas: number; ingreso: number; previo: number }[];
  previo: { desde: string; hasta: string; citas: number; facturado: number; cobrado: number; perdidas: number };
  medicos: { id: number; nombre: string; n: number; hechas: number; ingreso: number }[];
  /** Citas no canceladas por día ISO de la semana (1 = lunes) y hora. */
  calor: { dow: number; hora: number; n: number }[];
  citas: number; urgentes: number; cobertura: number; nuevos: number; pacientes: number;
  espera_min: number | null; anticipacion_dias: number | null;
}

/** ag-1c parte 2: una sala o un equipo que usan los estudios (el ítem dice cuál). */
export interface RecursoAgenda { id: number; nombre: string; tipo: 'sala' | 'equipo'; notas: string; activo: boolean; items: number }

/** ag-3 · lo que el panel de la cita trae de otros módulos (cada parte es null si no hay permiso para verla). */
export interface ExtrasCita {
  documentos: { id: number; tipo: 'factura' | 'nota_credito'; numero: string; ncf: string; estado: string; total: number }[] | null;
  recursos: { estudio: string; recurso: string }[];
  agendo: string | null;
  /** map-2b: `mapeo_por_facturar`, el mapeo vascular agregado durante el estudio que falta facturar. */
  pacs: { id: number; numero: string; estudio: string; estado: string; mapeo_por_facturar?: boolean }[] | null;
  evaluacion: { id: number; codigo: string; estado: string } | null;
  insumos: { documentos: string[]; faltantes: string[] } | null;
  alergias: string[] | null;
}

/**
 * cap-2 (docs/plan-capacidad.md, LAT-005): todo lo que la Agenda necesita al abrirse, en una sola petición
 * (GET /api/agenda/pantalla) en vez de siete. Cada parte es la misma respuesta que su ruta propia; lo que la persona no
 * tiene permiso de ver llega en null. La web reparte cada parte en la caché con la clave de su ruta.
 */
export interface PantallaAgenda {
  opciones: OpcionesAgenda;
  eventos: EventosAgenda;
  kpis: KpisAgenda;
  por_revisar: { rows: unknown[] };
  papelera_hoy: { rows: unknown[]; dias?: number };
  faltantes: unknown;
  tareas: ListaTareas | null;
}

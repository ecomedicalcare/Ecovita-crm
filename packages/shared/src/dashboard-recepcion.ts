/**
 * Panel de Recepción (con-7 · docs/plan-consultorio.md §4.3): cinco tarjetas con lo de hoy y lo de mañana. Como las del
 * médico, cada tarjeta es una sección con nombre que el superadmin otorga (con-6). Nunca lleva cédula, alergias ni notas.
 */
import type { BloqueDash } from './dashboard.js';
import type { PermisoPedido } from './permisos.js';

export type TarjetaRecepcion = 'rec_sala' | 'rec_cobrar' | 'rec_confirmar' | 'rec_riesgo' | 'rec_tareas';
export const TARJETAS_RECEPCION: [TarjetaRecepcion, string, string][] = [
  ['rec_sala', 'Llegadas y sala de espera', 'users'], ['rec_cobrar', 'Por cobrar antes de atender', 'banknote'], ['rec_confirmar', 'Confirmar las citas de mañana', 'calendar-check'],
  ['rec_riesgo', 'Riesgo de no venir', 'triangle-alert'], ['rec_tareas', 'Mis tareas', 'list-checks'],
];
export const PERMISOS_TARJETA_RECEPCION: Record<TarjetaRecepcion, PermisoPedido[]> = {
  rec_sala: ['puede_ver_citas'], rec_cobrar: ['puede_ver_citas'], rec_confirmar: ['puede_ver_citas'], rec_riesgo: ['puede_ver_citas'], rec_tareas: ['puede_ver_tareas'],
};

export interface CitaRecepcion {
  id: number; nombre: string; telefono: string | null; estudio: string | null; medico: string | null;
  /** 'AAAA-MM-DD HH:MM:SS'; a las 00:00, sin hora. */
  fecha: string;
  estado: 'atencion' | 'sala' | 'confirmada' | 'pendiente';
  /** Minutos desde que llegó. */
  minutos: number | null;
  /** Pasaron 30 minutos de su hora (solo cuenta para quien no ha llegado). */
  tarde: boolean;
}
export interface SalaRecepcion { sala: CitaRecepcion[]; por_llegar: CitaRecepcion[]; total_sala: number; total_por_llegar: number; en_atencion: number }
/** `factura`: ya tiene factura con saldo. `en_ventas`: no nació de la cita, así que la Agenda no la puede cobrar. */
export interface CobroRecepcion extends CitaRecepcion { monto: number; factura: { id: number; numero: string; en_ventas: boolean } | null }
export interface MananaRecepcion { dia: string; citas: number; total: number; filas: CitaRecepcion[]; /** Feriado de ese día. */ nota: string | null }
export interface RiesgoRecepcion extends CitaRecepcion { nivel: 'alto' | 'medio'; motivo: string }
export interface TareaRecepcion { id: number; titulo: string; fecha: string; hora: string | null; prioridad: 'baja' | 'normal' | 'alta'; vencida: boolean; paciente: string | null; puede_completar: boolean }
export interface RecepcionDash {
  /** `estado`: marcar la llegada, confirmar y cobrar. `ventas`: abrir la factura. */
  puede: { estado: boolean; ventas: boolean };
  sala: BloqueDash<SalaRecepcion> | null;
  cobrar: BloqueDash<{ total: number; monto: number; filas: CobroRecepcion[] }> | null;
  confirmar: BloqueDash<MananaRecepcion> | null;
  riesgo: BloqueDash<{ total: number; filas: RiesgoRecepcion[] }> | null;
  tareas: BloqueDash<{ total: number; vencidas: number; filas: TareaRecepcion[] }> | null;
}

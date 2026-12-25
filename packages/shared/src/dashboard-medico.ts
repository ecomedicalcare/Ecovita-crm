/**
 * Panel del médico (con-5 · docs/plan-consultorio.md §4.2 y §4.3): seis tarjetas SIEMPRE con lo suyo. El filtro por médico
 * lo pone la API; la pantalla no decide de quién son los datos. Cada tarjeta es una sección con nombre, para que en con-6
 * el superadmin las otorgue por usuario.
 */
import type { BloqueDash } from './dashboard.js';
import type { FilaConsultorio } from './consultorio.js';
import type { PermisoPedido } from './permisos.js';

export type TarjetaMedico = 'med_atender' | 'med_consulta' | 'med_seguimiento' | 'med_firmar' | 'med_agenda' | 'med_cifras';
export const TARJETAS_MEDICO: [TarjetaMedico, string, string][] = [
  ['med_atender', 'Por atender hoy', 'users'], ['med_consulta', 'En consulta', 'file-pen-line'], ['med_seguimiento', 'Seguimientos', 'calendar-clock'],
  ['med_firmar', 'Por firmar', 'signature'], ['med_agenda', 'Mi agenda', 'calendar-days'], ['med_cifras', 'Mis cifras', 'chart-column'],
];
/** Con cualquiera de estos permisos se ve la tarjeta. «Por firmar» trae solo las clases que el usuario puede abrir. */
export const PERMISOS_TARJETA_MEDICO: Record<TarjetaMedico, PermisoPedido[]> = {
  med_atender: ['puede_ver_consultorio'], med_consulta: ['puede_ver_consultorio'], med_seguimiento: ['puede_ver_consultorio'],
  med_firmar: ['puede_ver_evaluaciones', 'puede_ver_pacs'],
  med_agenda: ['puede_ver_citas', 'puede_ver_consultorio'], med_cifras: ['puede_ver_consultorio'],
};

/** Las primeras filas de una lista y cuántas hay en total. `destacadas`: en la sala, vencidos o sin completar. */
export interface ListaMedicoDash { total: number; destacadas: number; filas: FilaConsultorio[] }
export type ClasePorFirmar = 'evaluacion' | 'nota' | 'informe';
export interface PorFirmar { clase: ClasePorFirmar; id: number; codigo: string | null; fecha: string | null; paciente: string }
export interface DiaMedicoDash { dia: string; citas: number; sin_confirmar: number; desde: string | null; hasta: string | null; /** Feriado o ausencia del médico. */ nota: string | null }
export interface CifrasMedicoDash {
  semana: number; semana_prev: number; mes: number; mes_prev: number;
  /** Diagnósticos de las consultas finalizadas en los últimos 90 días. */
  dx: { codigo: string | null; nombre: string; n: number }[];
}
export interface MedicoDash {
  /** De qué médico son los datos; null = todos (solo el superadmin). */
  id: number | null;
  /** El usuario está unido a la ficha de un médico. */
  ficha: boolean;
  /** Sin ficha y sin ser superadmin: no hay nada suyo que mostrar. */
  sin_ficha: boolean;
  puede: { atender: boolean; agendar: boolean };
  siguiente: { cita_id: number; nombre: string } | null;
  atender: BloqueDash<ListaMedicoDash> | null;
  consulta: BloqueDash<ListaMedicoDash> | null;
  seguimiento: BloqueDash<ListaMedicoDash> | null;
  firmar: BloqueDash<{ total: number; filas: PorFirmar[] }> | null;
  agenda: BloqueDash<DiaMedicoDash[]> | null;
  cifras: BloqueDash<CifrasMedicoDash> | null;
}

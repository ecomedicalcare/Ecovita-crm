/** Pantalla de turnos de la sala de espera (agenda-tv.php). Solo lo que se configuró mostrar: nunca teléfono, cédula ni correo. */
export type ModoNombreTv = 'iniciales' | 'nombre_apellido' | 'completo';
export interface OpcionesTv {
  titulo: string; mensaje: string; nombreModo: ModoNombreTv; estudio: boolean; medico: boolean; turno: boolean;
  sonido: boolean; voz: boolean; refresco: number; vozTexto: string; vozRepetir: number; vozVel: number; aviso: number;
}
export interface TurnoTv { id: number; n: number; turno: string; nombre: string; estudio?: string; medico?: string; medicoVoz?: string; seg?: number; min?: number }
export interface LlamadoTv extends Partial<TurnoTv> { s: number; edad: number; prueba?: boolean }
export interface EstadoTv {
  opc: OpcionesTv; atencion: TurnoTv[]; espera: TurnoTv[]; proximas: number; seq: number; llamados: LlamadoTv[];
  cerrado: { abre: string | null } | null; clinica: string; logo: string | null; verNombre: boolean;
  /** La cabecera pide logo pero la clínica no subió uno: se muestra la marca Ecognia (blanca). */
  marca?: boolean;
}
/** Ventana «Pantalla para la sala» de la Agenda: compartir = puede crear / cambiar el enlace (Configurar el sistema). */
export interface EnlaceTv { compartir: boolean; token: string | null; clinica: string }

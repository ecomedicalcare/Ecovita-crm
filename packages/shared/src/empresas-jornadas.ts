import { z } from 'zod';

/**
 * Jornadas de evaluación de una empresa (empresas-4, plan-empresas §3 y §7): un bloque de citas de la Agenda para varios
 * empleados, en la clínica o «en sitio», con su evaluación «solicitada» para cada uno y los certificados en lote.
 */
export const LUGARES_JORNADA = [['clinica', 'En la clínica'], ['sitio', 'En la empresa']] as const;
export type LugarJornada = (typeof LUGARES_JORNADA)[number][0];
export type EstadoJornada = 'programada' | 'cerrada' | 'anulada';

export interface JornadaFila {
  id: number; nombre: string; fecha: string; hora: string; minutos: number; lugar: LugarJornada; direccion: string;
  servicio: string; medico: string; tipo_examen: string; estado: EstadoJornada; notas: string;
  /** Empleados citados, los que ya vinieron (cita completada) y los que tienen la evaluación firmada. */
  citados: number; atendidos: number; firmadas: number;
}

/** Cada empleado de la jornada con su cita y su evaluación. */
export interface JornadaEmpleado {
  paciente_id: number; nombre: string; documento: string; cargo: string; hora: string;
  cita_id: number | null; cita_estado: string | null; eval_id: number | null; eval_codigo: string | null;
  eval_estado: string | null; aptitud: string | null;
}
export interface JornadaDetalle { jornada: JornadaFila; empleados: JornadaEmpleado[] }

export const crearJornadaSchema = z.object({
  nombre: z.string().trim().max(120).default(''),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha de la jornada.'),
  hora: z.string().regex(/^\d{2}:\d{2}$/, 'Elige la hora de inicio.'),
  minutos: z.coerce.number().int().min(5, 'Cada turno dura al menos 5 minutos.').max(120, 'Cada turno dura como máximo 120 minutos.'),
  /** Empleados atendidos a la vez (varias estaciones o médicos): el bloque avanza cada `minutos` con este grupo. */
  simultaneos: z.coerce.number().int().min(1).max(20).default(1),
  lugar: z.enum(['clinica', 'sitio']),
  direccion: z.string().trim().max(255).default(''),
  medico_id: z.coerce.number().int().positive('Elige el médico de la jornada.'),
  item_id: z.coerce.number().int().positive('Elige el servicio que se hace.'),
  tipo_examen: z.string().max(40).default(''),
  notas: z.string().trim().max(1000).default(''),
  pacientes: z.array(z.number().int().positive()).min(1, 'Elige al menos un empleado.').max(300, 'Una jornada tiene como máximo 300 empleados.'),
  evaluaciones: z.boolean().default(true),
  /** Agendar aunque el médico ya tenga citas a esa hora o esté fuera de su horario (pide «Agendar sobrecupo»). */
  forzar: z.boolean().default(false),
});
export type CrearJornada = z.infer<typeof crearJornadaSchema>;

/** Respuesta al crear: si hay choques y no se forzó, no se crea nada y se listan. */
export type ResultadoJornada =
  | { ok: true; id: number; citas: number; evaluaciones: number; msg: string }
  | { ok: false; choques: { hora: string; nombre: string; con: string }[]; msg: string };

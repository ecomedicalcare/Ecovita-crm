/**
 * Tareas (agenda-tareas-actions.php del CRM): pendientes con fecha (y hora opcional), duración, prioridad, categoría,
 * repetición, paciente y cita vinculados, asignación a otra persona o «para todo el equipo».
 */
import { z } from 'zod';
export const CATEGORIAS_TAREA = ['general', 'llamada', 'seguimiento', 'resultados', 'administrativo', 'compras'] as const;
export const NOMBRES_CATEGORIA: Record<CategoriaTarea, string> = {
  general: 'General', llamada: 'Llamada', seguimiento: 'Seguimiento', resultados: 'Resultados', administrativo: 'Administrativo', compras: 'Compras',
};
export type CategoriaTarea = (typeof CATEGORIAS_TAREA)[number];
export type PrioridadTarea = 'baja' | 'normal' | 'alta';
export type RepetirTarea = 'no' | 'diaria' | 'semanal' | 'mensual';
export type VistaTareas = 'cargo' | 'mias' | 'asignadas' | 'delegadas' | 'equipo';
export interface Tarea {
  id: number; titulo: string; descripcion: string | null; fecha: string; hora: string | null; duracion: number;
  prioridad: PrioridadTarea; categoria: CategoriaTarea; repetir: RepetirTarea; compartida: boolean; completada: boolean; completada_en: string | null;
  paciente_id: number | null; paciente: string | null; cita_id: number | null; asignado_a: number | null; asignado_nombre: string | null;
  creado_por: number; creador_nombre: string | null; completada_por_nombre: string | null;
  puede_editar: boolean; puede_completar: boolean; puede_mover: boolean; vencida: boolean;
}
export interface ListaTareas { tareas: Tarea[]; vencidas: Tarea[]; desde: string; hasta: string; vista: VistaTareas; equipo: boolean; hoy: string }

/** La bandeja (lista por estado) de tareas.php. */
export type EstadoBandeja = 'pendientes' | 'vencidas' | 'hoy' | 'proximas' | 'sinhora' | 'completadas';
export interface BandejaTareas {
  tareas: Tarea[]; conteos: Record<EstadoBandeja | 'hechas_hoy', number>; vistas: Partial<Record<VistaTareas, number>>;
  personas: { id: number; nombre: string; pendientes: number; vencidas: number; yo: boolean }[];
  ver: VistaTareas; estado: EstadoBandeja; dia: string | null; equipo: boolean; pagina: number; paginas: number; total: number;
}
/** El aviso de tareas que sale al abrir la Agenda. */
export interface AvisoTareas { hoy: number; vencidas: number; total: number; tareas: Tarea[] }

/**
 * Nueva tarea o editar tarea (Parte B, M3 de Agenda y Tareas, 24-dic-2026): la misma regla en la pantalla (error bajo cada
 * campo) y en la API. La hora va vacía si la tarea es «sin hora».
 */
export const tareaSchema = z.object({
  id: z.number().int().positive().optional(),
  titulo: z.string().trim().min(1, 'Escribe qué hay que hacer.').max(200, 'El título admite hasta 200 caracteres.'),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha de la tarea.'),
  hora: z.union([z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Escribe la hora como 9:30 a. m. o déjala vacía.'), z.null()]),
  duracion: z.number().int().min(15, 'La duración va de 15 minutos a 12 horas.').max(720, 'La duración va de 15 minutos a 12 horas.'),
  prioridad: z.enum(['baja', 'normal', 'alta']),
  categoria: z.enum(CATEGORIAS_TAREA),
  repetir: z.enum(['no', 'diaria', 'semanal', 'mensual']),
  compartida: z.boolean(),
  asignado_a: z.union([z.number().int().positive(), z.null()]),
  paciente_id: z.union([z.number().int().positive(), z.null()]),
  descripcion: z.string().max(4000, 'Las notas admiten hasta 4,000 caracteres.'),
});
export type TareaEntrada = z.infer<typeof tareaSchema>;

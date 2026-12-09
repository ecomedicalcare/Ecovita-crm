import type { CentroInv } from './inventario-tipos.js';
import { z } from 'zod';

/**
 * Médicos (medicos-actions.php · includes/medicos_helpers.php del CRM): directorio, consultorio de cada
 * médico («Mi día», pacientes con su evolución, consultas, agenda, horario, firma y sello, perfil) y su vínculo con el
 * usuario del CRM (admin_users.id = medicos.admin_user_id): Mi perfil y Usuarios lo muestran.
 */
export const VISTAS_MEDICOS = ['activos', 'sin_firma', 'inactivos', 'todos'] as const;
export type VistaMedicos = (typeof VISTAS_MEDICOS)[number];
export const DIAS_SEMANA: Record<number, string> = { 1: 'Lunes', 2: 'Martes', 3: 'Miércoles', 4: 'Jueves', 5: 'Viernes', 6: 'Sábado', 7: 'Domingo' };
export const TIPOS_CONSULTA_HC: Record<string, [string, string, string]> = {
  primera: ['Primera vez', 'user-plus', '#0d9488'], consulta: ['Consulta', 'stethoscope', '#2563eb'], seguimiento: ['Seguimiento', 'repeat', '#7c3aed'],
  control: ['Control', 'calendar-check', '#0891b2'], resultados: ['Lectura de resultados', 'file-search', '#d97706'], urgencia: ['Urgencia', 'siren', '#dc2626'],
  preventiva: ['Chequeo preventivo', 'shield-check', '#059669'],
};

/** Qué puede hacer quien mira (md_perm del CRM). */
export interface PermisosMedicos {
  admin: boolean;
  todos: boolean;
  crearOtros: boolean;
  eliminar: boolean;
  editarRol: boolean;
  hc: boolean;
  agenda: boolean;
  especialidades: boolean;
}
export interface Especialidad { id: number; nombre: string; icono: string; orden: number; activo: boolean; medicos: number; total: number }
export interface UsuarioVinculable { id: number; nombre: string; email: string; rol: string }
export interface OpcionesMedicos {
  perm: PermisosMedicos;
  /** Médico vinculado a mi usuario (aunque esté inactivo). */
  mio: { id: number; nombre: string; activo: boolean } | null;
  /** ¿Un usuario puede crear su propio perfil? (cfg md_autoperfil). */
  autoperfil: boolean;
  especialidades: Especialidad[];
}

export interface Horario { dia: number; inicio: string; fin: string }
export interface FilaMedico {
  id: number;
  titulo: string;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  sexo: string;
  cedula: string | null;
  exequatur: string | null;
  cmd: string | null;
  especialidad: string | null;
  especialidadId: number | null;
  subespecialidad: string | null;
  consultorio: string | null;
  telefono: string | null;
  email: string | null;
  foto: string | null;
  activo: boolean;
  firma: boolean;
  sello: boolean;
  usuarioId: number | null;
  usuario: string | null;
  esMio: boolean;
  puedeEditar: boolean;
  citasHoy: number;
  consultas30: number;
  consultasTotal: number;
  pacientes: number;
}
export interface ListaMedicos { rows: FilaMedico[]; conteos: Record<VistaMedicos, number> }
export interface ResumenMedicos {
  kpi: { total: number; activos: number; especialidades: number; sinUsuario: number; sinDocumentos: number; consultasHoy: number; citasHoy: number; evaluaciones: number; notas: number };
  actividad: { id: number; nombre: string; n: number; hoy: number; foto: string | null; sexo: string | null }[];
  empresas: { id: number; nombre: string; pend: number }[];
  /** Consultas por día de las últimas 5 semanas (fecha ISO, la más vieja primero). */
  dias: { f: string; n: number }[];
  /** Médicos activos por especialidad. */
  porEspecialidad: { nombre: string; n: number }[];
}

export interface StatsMedico {
  consultas: number; consultas30: number; pacientes: number; borradores: number; citasHoy: number; citasPend: number;
  certificados: number; historias: number; evaluacionesPend: number; notasPend: number; controles: number;
}
export interface Medico extends FilaMedico {
  fechaNacimiento: string | null;
  telefonoAlt: string | null;
  direccion: string | null;
  notas: string | null;
  firmaPath: string | null;
  selloPath: string | null;
  selloForma: 'circular' | 'rectangular';
  usuarioEmail: string | null;
  usuarioRol: string | null;
  horarios: Horario[];
  creado: string | null;
  stats: StatsMedico;
}

export interface CitaMedico { id: number; pacienteId: number | null; nombre: string; fecha: string; estado: string; estudio: string | null; telefono?: string | null; hcId: number | null; consultaId?: number | null; consultaEstado?: string | null }
export interface DiaMedico {
  stats: StatsMedico;
  citas: CitaMedico[];
  borradores: { id: number; fecha: string | null; motivo: string | null; hcId: number; paciente: string }[];
  controles: { id: number; fecha: string; dx: string | null; hcId: number; pacienteId: number; paciente: string; telefono: string | null }[];
  documentos: { tipo: 'evaluacion' | 'nota'; id: number; codigo: string | null; fecha: string | null; paciente: string; evaluacionId?: number | null }[];
  serie: { m: string; n: number }[];
  dx: { c: string | null; n: string; v: number }[];
}
export interface PacienteMedico {
  id: number; codigo: string | null; nombre: string; sexo: string | null; edad: string; documento: string | null; telefono: string | null; foto: string | null;
  hcId: number | null; expediente: string | null; ultima: string | null; primera: string | null; consultas: number; citas: number; alergia: boolean;
  dx: { cie10: string | null; nombre: string } | null; proximoControl: string | null;
}
export interface PaginaMedicos<T> { rows: T[]; total: number; page: number; pages: number; desde: number; hasta: number }
export interface ConsultaMedico {
  id: number; fecha: string | null; tipo: string; estado: string; motivo: string | null; cie10: string | null; dx: string | null; proximoControl: string | null; hcId: number;
  pacienteId: number; paciente: string; edad: string; pa: string | null; imc: number | null;
}
export interface EvolucionPaciente {
  alergias: string[];
  consultas: { id: number; fecha: string | null; tipo: string; medicoId: number | null; medico: string | null; motivo: string | null; cie10: string | null; dx: string | null;
    plan: string | null; signos: { pas: number | null; pad: number | null; peso: number | null; imc: number | null; glucosa: number | null } }[];
}

const txt = (max: number) => z.string().trim().max(max).default('');
const horarioSchema = z.object({ dia: z.number().int().min(1).max(7), inicio: z.string().regex(/^\d{2}:\d{2}$/), fin: z.string().regex(/^\d{2}:\d{2}$/) })
  .refine((h) => h.fin > h.inicio, 'La hora de salida debe ser después de la de entrada.');
export const horariosSchema = z.array(horarioSchema).max(21).refine((hs) => {
  // sin bloques que se crucen el mismo día
  const por = new Map<number, Horario[]>();
  hs.forEach((h) => por.set(h.dia, [...(por.get(h.dia) ?? []), h]));
  return [...por.values()].every((l) => l.sort((a, b) => a.inicio.localeCompare(b.inicio)).every((h, i) => i === 0 || h.inicio >= l[i - 1]!.fin));
}, 'Hay bloques del horario que se cruzan el mismo día.');

export const medicoSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(80),
  apellido: z.string().trim().min(1, 'El apellido es obligatorio.').max(80),
  cedula: txt(20),
  sexo: z.enum(['M', 'F']).catch('M'),
  fechaNacimiento: z.string().trim().default('').refine((v) => v === '' || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v <= new Date().toISOString().slice(0, 10)), 'La fecha de nacimiento no es válida.'),
  exequatur: txt(30),
  cmd: txt(30),
  especialidadId: z.coerce.number().int().positive().nullable().catch(null),
  subespecialidad: txt(100),
  consultorio: txt(80),
  email: z.string().trim().max(100).default('').refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'El correo no es válido.'),
  telefono: txt(30),
  telefonoAlt: txt(30),
  direccion: txt(255),
  notas: txt(3000),
  horarios: horariosSchema.optional(),
  /** Solo el superadmin: usuario vinculado (null = sin usuario). undefined = no cambiar. */
  usuarioId: z.number().int().positive().nullable().optional(),
  /** Crear el perfil vinculado a mi propio usuario. */
  soyYo: z.boolean().default(false),
});
export type EntradaMedico = z.input<typeof medicoSchema>;
export type RespuestaMedicos = { success: true; id?: number; mensaje: string; activo?: boolean } | { success: false; error: string };

export const especialidadSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(100),
  icono: z.string().trim().max(40).default('stethoscope'),
  orden: z.coerce.number().int().min(0).max(999).default(0),
  activo: z.boolean().default(true),
});

/** Título según el sexo (md_titulo). */
export const tituloMedico = (sexo: string | null | undefined) => (String(sexo ?? '').toUpperCase() === 'F' ? 'Dra.' : 'Dr.');

/** Ficha del médico en PDF con las opciones de Configuraciones › Médicos y especialidades. */
export interface FichaMedicoPdf {
  centro: CentroInv; medico: Medico; firma: string | null; sello: string | null; selloCentro: string | null;
  director: { nombre: string; exequatur: string; cmd: string; cargo: string; firma: string | null };
  cfg: { horarios: boolean; notas: boolean; selloCentro: boolean; selloMedico: boolean; firma: boolean; papel: 'Letter' | 'A4'; pie: string;
    firma_w: number; firma_h: number; sello_mm: number; sello_w: number; sello_h: number; selloCentro_mm: number };
}

/** ag-1c: un período (días completos) en que el médico no atiende. */
export interface AusenciaMedico { id: number; desde: string; hasta: string; motivo: string }

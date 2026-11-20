import { z } from 'zod';

/**
 * Alta y edición de pacientes (pacientes-actions.php › crear_paciente, crear_paciente_ajax, editar_paciente,
 * completar_datos, guardar_etiquetas, vincular_cita, verificar_duplicado, buscar_ajax). Mismos campos que el CRM.
 */
export const DOC_TIPOS = ['cedula', 'pasaporte', 'ninguno'] as const;
export const PARENTESCOS = ['Madre', 'Padre', 'Abuela', 'Abuelo', 'Tía', 'Tío', 'Hermana', 'Hermano', 'Tutor legal', 'Otro'] as const;
export const TIPOS_SANGRE = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Desconocido'] as const;
export const ESTADOS_CIVILES: Record<string, string> = { soltero: 'Soltero/a', casado: 'Casado/a', union_libre: 'Unión libre', divorciado: 'Divorciado/a', viudo: 'Viudo/a', otro: 'Otro' };
export const NACIONALIDADES = ['Dominicana', 'Haitiana', 'Venezolana', 'Estadounidense', 'Española', 'Colombiana', 'Cubana', 'Puertorriqueña'];

const txt = (max: number) => z.string().trim().max(max).default('');
const hoy = () => new Date().toISOString().slice(0, 10);
const fecha = z.string().trim().default('').refine((v) => v === '' || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && v <= hoy()), 'La fecha de nacimiento no es válida.');

export const pacienteSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(80),
  apellido: z.string().trim().min(1, 'El apellido es obligatorio.').max(80),
  sexo: z.enum(['M', 'F', 'Otro']).catch('Otro'),
  docTipo: z.enum(DOC_TIPOS).catch('cedula'),
  cedula: txt(20),
  pasaporte: txt(20),
  fechaNacimiento: fecha,
  nacionalidad: txt(60),
  telefono: txt(20),
  telefono2: txt(20),
  email: z.string().trim().max(120).default('').refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'El correo no es válido.'),
  direccion: txt(500),
  notas: txt(5000),
  empresaId: z.coerce.number().int().positive().nullable().catch(null),
  /** Cargo y área del trabajador en su empresa (pacientes-5; solo con empresa). */
  cargo: txt(100),
  area: txt(100),
  esMenor: z.boolean().default(false),
  tutorNombre: txt(120),
  tutorParentesco: txt(40),
  tutorCedula: txt(20),
  tutorTelefono: txt(20),
  // Datos clínicos generales: se guardan en su historia clínica (solo si ya la tiene)
  tipoSangre: z.enum(TIPOS_SANGRE).catch('Desconocido'),
  estadoCivil: z.string().trim().max(20).default('soltero'),
  ocupacion: txt(80),
  seguroMedico: txt(100),
  numeroPoliza: txt(60),
  /** «No es la misma persona»: crear aunque haya un posible duplicado por nombre (el documento repetido siempre bloquea). */
  confirmarDuplicado: z.boolean().default(false),
  /** Vino de una cita de la Agenda: al crear, la cita queda vinculada al paciente. */
  fromCita: z.coerce.number().int().nonnegative().default(0),
});
export type DatosFormPaciente = z.infer<typeof pacienteSchema>;
export type EntradaPaciente = z.input<typeof pacienteSchema>;

/** Datos guardados de un paciente para el formulario de edición. */
export interface PacienteEditar extends Omit<DatosFormPaciente, 'confirmarDuplicado' | 'fromCita'> {
  id: number;
  codigo: string | null;
  foto: string | null;
  hcId: number | null;
}

export type MotivoDuplicado = 'documento' | 'nombre_fecha' | 'nombre_telefono' | 'nombre';
export interface CoincidenciaDup {
  id: number;
  codigo: string | null;
  nombreCompleto: string;
  cedula: string | null;
  pasaporte: string | null;
  telefono: string | null;
  fechaNacimiento: string | null;
  activo: boolean;
  motivo: MotivoDuplicado;
  nivel: 'fuerte' | 'posible';
  razon: string;
}
export interface ResultadoDup {
  existe: boolean;
  /** Mismo documento: no se crea otro. */
  bloquea: boolean;
  coincidencias: CoincidenciaDup[];
}
export const duplicadoQuery = z.object({
  nombre: txt(80), apellido: txt(80), cedula: txt(20), pasaporte: txt(20), fechaNacimiento: txt(10), telefono: txt(20),
  excluir: z.coerce.number().int().nonnegative().catch(0),
});

export type RespuestaGuardarPaciente =
  | { success: true; id: number; codigo: string | null; nombreCompleto: string; mensaje: string }
  | { success: false; error: string; duplicado?: ResultadoDup };

export const completarSchema = z.object({
  telefono: txt(20), email: z.string().trim().max(120).default('').refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'El correo no es válido.'),
  direccion: txt(500), fechaNacimiento: fecha, cedula: txt(20),
});
export const etiquetasSchema = z.object({ etiquetas: z.array(z.string().max(30)).max(20) });
export const vincularCitaSchema = z.object({ citaId: z.number().int().positive(), pacienteId: z.number().int().positive() });

/** Búsqueda rápida (pmBuscar): la usan el modal «Buscar existente» y otros módulos. */
export interface PacienteBusqueda {
  id: number;
  codigo: string | null;
  nombreCompleto: string;
  iniciales: string;
  sexo: string | null;
  edad: number | null;
  cedula: string | null;
  pasaporte: string | null;
  telefono: string | null;
  foto: string | null;
  hcId: number | null;
  expediente: string | null;
}

/** Cédula dominicana: dígito verificador (Luhn), como pacientes-form.js. null si no tiene 11 dígitos. */
export function cedulaValida(c: string): boolean | null {
  const d = c.replace(/\D/g, '');
  if (d.length !== 11) return null;
  let s = 0;
  for (let i = 0; i < 10; i++) {
    let v = Number(d[i]) * (i % 2 ? 2 : 1);
    if (v > 9) v -= 9;
    s += v;
  }
  return (10 - (s % 10)) % 10 === Number(d[10]);
}

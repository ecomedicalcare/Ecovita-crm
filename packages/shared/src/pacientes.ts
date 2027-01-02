import { z } from 'zod';

/**
 * Pacientes: filtros de la lista, fila, pulso y gráficas.
 * La completitud del expediente pesa: documento 20, nacimiento 15, teléfono 15, correo 10, dirección 10, HC 30.
 */
export const CHIPS_PACIENTES = ['nuevos', 'sin_hc', 'con_hc', 'incompletos', 'saldo', 'estudio', 'cert', 'receta'] as const;
export const EDADES_PACIENTES = ['0-12', '13-17', '18-29', '30-44', '45-59', '60+', 'nd'] as const;
export const ORDENES_PACIENTES = ['recientes', 'antiguos', 'apellido', 'edad_asc', 'edad_desc', 'completitud_asc'] as const;
export const POR_PAGINA_PACIENTES = 10;

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).catch('');
/** pmFiltros: lo que no es válido se ignora (igual que el CRM). */
export const filtrosPacientesSchema = z.object({
  q: z.string().trim().max(80).catch('').default(''),
  chip: z.enum(CHIPS_PACIENTES).or(z.literal('')).catch('').default(''),
  sexo: z.enum(['M', 'F', 'Otro']).or(z.literal('')).catch('').default(''),
  edad: z.enum(EDADES_PACIENTES).or(z.literal('')).catch('').default(''),
  seguro: z.string().trim().max(100).catch('').default(''),
  empresa: z.coerce.number().int().min(0).catch(0).default(0),
  desde: fecha.default(''),
  hasta: fecha.default(''),
  orden: z.enum(ORDENES_PACIENTES).catch('recientes').default('recientes'),
  page: z.coerce.number().int().min(1).catch(1).default(1),
});
export type FiltrosPacientes = z.infer<typeof filtrosPacientesSchema>;

export interface AlertasPaciente {
  saldo: number;
  estudios: number;
  cert: boolean;
  alergia: number;
}
export interface FilaPaciente {
  id: number;
  codigo: string | null;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  iniciales: string;
  sexo: string | null;
  edad: number | null;
  cedula: string | null;
  pasaporte: string | null;
  telefono: string | null;
  email: string | null;
  foto: string | null;
  hcId: number | null;
  expediente: string | null;
  seguro: string | null;
  tipoSangre: string | null;
  empresa: string | null;
  completitud: number;
  faltan: string[];
  alta: string | null;
  nuevo: boolean;
  alertas: AlertasPaciente;
  etiquetas: string[];
  ultimaVisita: string | null;
  diasVisita: number | null;
}
export type ConteoChips = Record<'todos' | (typeof CHIPS_PACIENTES)[number], number>;
export interface ListaPacientes {
  pacientes: FilaPaciente[];
  total: number;
  page: number;
  pages: number;
  desde: number;
  hasta: number;
  conteo: ConteoChips;
}

export interface StatsPacientes {
  activos: number;
  nuevosMes: number;
  nuevosMesAnt: number;
  nuevosHoy: number;
  nuevos30: number;
  conHc: number;
  sinHc: number;
  pctHc: number;
  compProm: number;
  incompletos: number;
  atencion: { saldoN: number; saldoMonto: number; estudiosN: number; certPorVencer: number; alergiasCriticas: number };
  serie: { labels: string[]; altas: number[]; acumulado: number[] };
  edadSexo: { labels: string[]; M: number[]; F: number[]; Otro: number[] };
  seguros: { nombre: string; c: number }[];
  ultimo: { id: number; nombre: string; alta: string | null } | null;
}
/** Lo que no cambia a cada rato: opciones de los filtros y la papelera. */
export interface OpcionesPacientes {
  seguros: string[];
  empresas: { id: number; nombre: string }[];
  papelera: number;
}
export interface PulsoPacientes {
  activos: number;
  maxId: number;
  ultimo: { id: number; nombre: string } | null;
}

/** Vista rápida (pmDetalle). */
export interface RapidoPaciente {
  id: number;
  codigo: string | null;
  nombreCompleto: string;
  iniciales: string;
  sexo: string | null;
  edad: number | null;
  foto: string | null;
  cedula: string | null;
  pasaporte: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  empresa: string | null;
  hcId: number | null;
  expediente: string | null;
  seguro: string | null;
  tipoSangre: string | null;
  completitud: number;
  faltan: string[];
  alta: string | null;
  conteos: Record<'citas' | 'evaluaciones' | 'certificados' | 'estudios' | 'facturas' | 'documentos' | 'notas', number>;
  proximaCita: { estudio: string | null; fecha: string } | null;
  saldo: number;
  alergias: { agente: string; severidad: string }[];
}

/** Etiquetas rápidas (PM_ETIQUETAS): clave → [texto, ícono, color]. */
export const ETIQUETAS_PACIENTE: Record<string, readonly [string, string, string]> = {
  vip: ['VIP', 'crown', '#ca8a04'],
  embarazada: ['Embarazada', 'baby', '#db2777'],
  diabetico: ['Diabético', 'droplet', '#2563eb'],
  hipertenso: ['Hipertenso', 'heart-pulse', '#dc2626'],
  alergico: ['Alérgico', 'siren', '#ea580c'],
  movilidad: ['Movilidad reducida', 'person-standing', '#7c3aed'],
  cronico: ['Paciente crónico', 'activity', '#0d9488'],
  adulto_mayor: ['Adulto mayor', 'armchair', '#64748b'],
  auditiva: ['Discapacidad auditiva', 'ear', '#0891b2'],
  idioma: ['Otro idioma', 'languages', '#4f46e5'],
};

export const papeleraPacientesSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(200),
  motivo: z.string().trim().max(255).default(''),
});
export type RespuestaPacientes = { success: true; mensaje: string; movidos?: number; /** Los que se fueron a la papelera, para «Deshacer». */ ids?: number[] } | { success: false; error: string };

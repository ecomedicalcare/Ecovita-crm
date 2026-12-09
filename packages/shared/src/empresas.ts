import { z } from 'zod';

/**
 * Empresas · Salud ocupacional. Directorio con pulso, filtros (búsqueda, sector,
 * estado, con/sin correo, orden), tarjetas con cobertura, ficha (datos, empleados vinculados, evaluaciones y correos
 * enviados), alta/edición con validación de correos y RNC, activar/desactivar y papelera (una, selección o todo el filtro).
 * Crear, editar y eliminar: en el CRM piden permisos que no existen en su catálogo, así que solo el superadmin; igual aquí.
 */
export const ORDENES_EMP = ['nombre', 'evaluaciones', 'empleados', 'recientes'] as const;
export type OrdenEmp = (typeof ORDENES_EMP)[number];

export const filtrosEmpSchema = z.object({
  q: z.string().trim().max(100).catch(''),
  sector: z.string().trim().max(100).catch(''),
  activo: z.enum(['', '1', '0']).catch(''),
  correo: z.enum(['', 'si', 'no']).catch(''),
  orden: z.enum(ORDENES_EMP).catch('nombre'),
  p: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type FiltrosEmp = z.infer<typeof filtrosEmpSchema>;
export const FILTROS_EMP0: FiltrosEmp = { q: '', sector: '', activo: '', correo: '', orden: 'nombre', p: 1 };

export interface EmpresaFila {
  id: number; nombre: string; nombre_comercial: string; rnc: string; sector: string; activo: boolean;
  cantidad_empleados: number | null; contacto_nombre: string; contacto_cargo: string; email: string;
  vinculados: number; evaluaciones: number; ultima_eval: string | null; logo: string | null;
}
export interface PulsoEmp {
  total: number; activas: number; sin_correo: number; vinculados: number; eval_90: number; fin_90: number;
  /** Evaluaciones a empresas por semana: 12 valores, de hace 11 semanas a esta. */
  semanas: number[];
  /** Evaluaciones finalizadas por semana, alineadas con `semanas`. */
  semanasFin: number[];
  /** Las más evaluadas en 90 días, con sus empleados vinculados. */
  top: { id: number; nombre: string; n: number; vinc: number }[];
  /** Empresas activas por sector. */
  porSector: { sector: string; n: number }[];
  /** Evaluaciones a empresas aún en borrador (sin firmar). */
  borradores: number;
  /** Empresas activas sin ninguna evaluación en 90 días. */
  sinEval90: number;
}
export interface ListaEmp { filas: EmpresaFila[]; total: number; porPagina: number; pulso: PulsoEmp; sectores: string[]; perm: PermEmp }
export interface PermEmp {
  crear: boolean; editar: boolean; eliminar: boolean; reporte: boolean; correo: boolean; evaluaciones: boolean; pacientes: boolean;
  /** Plantillas de correo a empresas (puede_cfg_notificaciones) y emitir/enviar el Reporte de salud (puede_descargar_reporte_salud). */
  plantillas: boolean; reporteEmitir: boolean;
}

export interface FichaEmp {
  empresa: EmpresaFila & { telefono: string; direccion: string; notas: string; contacto_email: string; contacto_telefono: string; creado_en: string | null };
  stats: { vinculados: number; evaluaciones: number; finalizadas: number; borradores: number };
  pacientes: { id: number; nombre: string; codigo: string; cedula: string; cargo: string; area: string }[];
  evals: { id: number; codigo: string; estado: string; fecha: string; paciente: string }[];
  envios: { fecha: string; por: string; para: string; asunto: string; reporte: boolean; evaluaciones: number; ok: boolean; detalle: string }[];
  perm: PermEmp;
}

const correos = (etq: string) => z.string().trim().max(250).default('').superRefine((v, c) => {
  for (const e of v.split(/[;,\s]+/).filter(Boolean)) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) c.addIssue({ code: 'custom', message: `El ${etq} «${e}» no es válido.` });
  }
});
const t = (n: number) => z.string().trim().max(n).default('');
export const empresaSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(150),
  nombre_comercial: t(150),
  rnc: z.string().trim().max(20).default('').refine((v) => v === '' || /^[0-9\-\s]{5,20}$/.test(v), 'El RNC solo puede tener números y guiones.'),
  sector: t(100),
  cantidad_empleados: z.union([z.coerce.number().int().min(0).max(1_000_000), z.literal('')]).nullable().transform((v) => (v === '' ? null : v)).default(null),
  telefono: t(30),
  email: correos('correo'),
  contacto_nombre: t(150),
  contacto_cargo: t(100),
  contacto_email: correos('correo de Recursos Humanos'),
  contacto_telefono: t(40),
  direccion: t(255),
  notas: t(2000),
});
export type DatosEmpresa = z.infer<typeof empresaSchema>;
export type EntradaEmpresa = z.input<typeof empresaSchema>;

/** «Constructora del Caribe» → «CC» (primera y última palabra; como empIniciales del CRM). */
export function inicialesEmp(n: string): string {
  const p = n.trim().split(/\s+/).filter((w) => w.length > 2 || /^[A-ZÁÉÍÓÚÑ]/.test(w));
  const ps = p.length ? p : [n.trim()];
  const a = ps[0]!.charAt(0).toUpperCase();
  return a + (ps.length > 1 ? ps[ps.length - 1]!.charAt(0).toUpperCase() : ps[0]!.charAt(1).toUpperCase());
}
/** Color estable por empresa (empColor del CRM). */
export const colorEmp = (id: number) => ['#0d9488', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#059669', '#0891b2', '#4f46e5', '#ca8a04'][id % 9]!;
/** Cobertura: vinculados ÷ plantilla (null si no se indicó la plantilla). */
export const coberturaEmp = (vinc: number, hc: number | null) => (hc && hc > 0 ? Math.min(100, Math.round((vinc * 100) / hc)) : null);

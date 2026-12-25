import { z } from 'zod';
import type { CategoriaEmpresa } from './nomina.js';
import { cedulaValida } from './pacientes-form.js';

/**
 * Nómina nom-1 (plan-nomina §4b, §5 y §6): empleados propios del centro con su ficha, historial de salario, estructura
 * (departamentos, cargos con escala salarial y centros de costo), dependientes, formación, documentos privados e
 * importación por Excel. No son los empleados de las empresas cliente (`empresas-empleados.ts`).
 */

export const TIPOS_EMPLEADO = [
  ['fijo', 'Fijo'], ['temporal', 'Temporal'], ['por_obra', 'Por obra'],
  ['medico_asalariado', 'Médico asalariado'], ['honorarios', 'Médico por honorarios'],
] as const;
export type TipoEmpleado = (typeof TIPOS_EMPLEADO)[number][0];
export const PARENTESCOS_NOM = [['conyuge', 'Cónyuge'], ['hijo', 'Hijo o hija'], ['padre', 'Padre'], ['madre', 'Madre'], ['otro', 'Otro']] as const;
export type Parentesco = (typeof PARENTESCOS_NOM)[number][0];
export const TIPOS_FORMACION = [
  ['academico', 'Nivel académico o título'], ['exequatur', 'Exequátur'], ['colegiatura', 'Colegiatura'], ['certificacion', 'Certificación'],
] as const;
export type TipoFormacion = (typeof TIPOS_FORMACION)[number][0];
export const TIPOS_DOC_EMPLEADO = [
  ['contrato', 'Contrato'], ['cedula', 'Cédula'], ['titulo', 'Título'], ['certificado', 'Certificado'],
  ['amonestacion', 'Amonestación'], ['otro', 'Otro'],
] as const;
export type TipoDocEmpleado = (typeof TIPOS_DOC_EMPLEADO)[number][0];
export const FORMAS_PAGO = [['transferencia', 'Transferencia'], ['cheque', 'Cheque'], ['efectivo', 'Efectivo']] as const;
export type FormaPago = (typeof FORMAS_PAGO)[number][0];

/** Nombre legible de una clave de las listas de arriba. */
export const nombreDe = (lista: readonly (readonly [string, string])[], clave: string | null | undefined) =>
  lista.find(([k]) => k === clave)?.[1] ?? '';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const texto = (max: number) => z.string().trim().max(max).default('');
const fechaOpcional = z.union([z.string().regex(FECHA, 'Fecha no válida.'), z.literal(''), z.null()]).default(null)
  .transform((v) => v || null);
const fecha = z.string().regex(FECHA, 'Fecha no válida.');
const idOpcional = z.union([z.number().int().positive(), z.null()]).default(null);

export const empleadoSchema = z.object({
  id: z.number().int().positive().optional(),
  codigo: texto(20),
  nombres: z.string().trim().min(1, 'Escribe los nombres.').max(120),
  apellidos: z.string().trim().min(1, 'Escribe los apellidos.').max(120),
  // FRM-006: el dígito verificador se revisa igual en la pantalla y en la API (11 dígitos con o sin guiones = cédula)
  documento: z.string().trim().min(5, 'Escribe la cédula o el pasaporte.').max(30)
    .refine((v) => !(/^\d[\d-]+$/.test(v) && v.replace(/\D/g, '').length === 11 && cedulaValida(v.replace(/\D/g, '')) === false),
      'El dígito verificador de la cédula no coincide.'),
  sexo: z.union([z.enum(['M', 'F']), z.literal(''), z.null()]).default(null).transform((v) => v || null),
  nacimiento: fechaOpcional,
  telefono: texto(40),
  correo: texto(200).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Escribe un correo válido, como nombre@dominio.com.'), // FRM-007
  direccion: texto(300), nss: texto(30),
  tipo: z.enum(['fijo', 'temporal', 'por_obra', 'medico_asalariado', 'honorarios']).default('fijo'),
  socio: z.boolean().default(false),
  departamento_id: idOpcional, cargo_id: idOpcional, nivel_id: idOpcional, centro_costo_id: idOpcional,
  usuario_id: idOpcional, medico_id: idOpcional,
  ingreso: fecha,
  forma_pago: z.enum(['transferencia', 'cheque', 'efectivo']).default('transferencia'),
  banco: texto(80),
  tipo_cuenta: z.union([z.enum(['ahorro', 'corriente']), z.literal(''), z.null()]).default(null).transform((v) => v || null),
  /** Solo se manda al cambiarla; vacía = se conserva la guardada. */
  cuenta: z.string().trim().max(30).regex(/^[\d-]*$/, 'La cuenta solo lleva números y guiones.').default(''),
  emergencia_nombre: texto(120), emergencia_telefono: texto(40), emergencia_parentesco: texto(40),
  notas: texto(1000),
  /** Salario mensual inicial (solo al crear; después se cambia con el historial). */
  salario: z.number({ message: 'Escribe el salario en números.' }).nonnegative('El salario no puede ser negativo.').max(99_999_999, 'El salario pasa de RD$ 99,999,999.00.').optional(),
});
export type EmpleadoEntrada = z.input<typeof empleadoSchema>;
export type EmpleadoDatos = z.output<typeof empleadoSchema>;

export const salarioSchema = z.object({
  empleado_id: z.number().int().positive(),
  monto: z.number({ message: 'Escribe el salario.' }).positive('El salario debe ser mayor que cero.').max(99_999_999), // CON-009
  vigente_desde: fecha,
  motivo: z.string().trim().min(3, 'Escribe el motivo del cambio.').max(200),
});
export const bajaSchema = z.object({
  id: z.number().int().positive(), salida: fecha,
  motivo: z.string().trim().min(3, 'Escribe el motivo de la salida.').max(300),
});
export const dependienteSchema = z.object({
  id: z.number().int().positive().optional(), empleado_id: z.number().int().positive(),
  nombre: z.string().trim().min(2, 'Escribe el nombre.').max(120),
  parentesco: z.enum(['conyuge', 'hijo', 'padre', 'madre', 'otro']),
  nacimiento: fechaOpcional, documento: texto(30), adicional_sfs: z.boolean().default(false),
});
export const formacionSchema = z.object({
  id: z.number().int().positive().optional(), empleado_id: z.number().int().positive(),
  tipo: z.enum(['academico', 'exequatur', 'colegiatura', 'certificacion']),
  descripcion: z.string().trim().min(2, 'Escribe la descripción.').max(200),
  institucion: texto(150), numero: texto(60), fecha: fechaOpcional, vence: fechaOpcional,
});
export const departamentoSchema = z.object({
  id: z.number().int().positive().optional(), nombre: z.string().trim().min(2, 'Escribe el nombre.').max(80),
});
export const centroCostoSchema = z.object({
  id: z.number().int().positive().optional(),
  codigo: z.string().trim().min(1, 'Escribe el código.').max(20), nombre: z.string().trim().min(2, 'Escribe el nombre.').max(80),
});
export const nivelSchema = z.object({
  id: z.number().int().positive().optional(), nivel: z.string().trim().min(1, 'Escribe el nivel.').max(40),
  minimo: z.number().nonnegative(), maximo: z.number().nonnegative(),
}).refine((n) => n.maximo >= n.minimo, { message: 'El máximo no puede ser menor que el mínimo.', path: ['maximo'] });
export const cargoSchema = z.object({
  id: z.number().int().positive().optional(), nombre: z.string().trim().min(2, 'Escribe el nombre.').max(80),
  departamento_id: idOpcional, niveles: z.array(nivelSchema).max(20).default([]),
});

/** Una fila del Excel de empleados (todo texto; el servidor valida). */
export const filaEmpleadoSchema = z.object({
  fila: z.number().int(),
  documento: texto(30), nombres: texto(120), apellidos: texto(120), sexo: texto(12), nacimiento: texto(20),
  telefono: texto(40), correo: texto(200), departamento: texto(80), cargo: texto(80), tipo: texto(30),
  ingreso: texto(20), salario: texto(30),
});
export type FilaEmpleado = z.infer<typeof filaEmpleadoSchema>;
export const importarEmpleadosSchema = z.object({
  archivo: texto(200),
  filas: z.array(filaEmpleadoSchema).min(1, 'El archivo no trae empleados.').max(1000, 'Máximo 1000 empleados por archivo.'),
});
export interface ResultadoImportacion { nuevos: number; actualizados: number; omitidos: { fila: number; motivo: string }[] }

// ---- Lo que devuelve la API ----

export interface EmpleadoNomFila {
  id: number; codigo: string; nombre: string; documento: string; tipo: TipoEmpleado; socio: boolean;
  departamento: string; cargo: string; centro: string; ingreso: string; estado: 'activo' | 'baja'; salida: string | null;
  salario: number | null; usuario: boolean; medico: boolean;
  /** hon-4c2b (BTN-006): es la ficha de quien mira (no registra sus propias ausencias, control interno) */
  propio: boolean;
}
export interface FiltrosEmpleadosNom { q: string; estado: '' | 'activo' | 'baja'; tipo: '' | TipoEmpleado; dep: string; p: number }
export interface ListaEmpleadosNomina { filas: EmpleadoNomFila[]; total: number; porPagina: number }

export interface SalarioHist { id: number; monto: number; vigenteDesde: string; motivo: string; por: string }
export interface DependienteFila { id: number; nombre: string; parentesco: Parentesco; nacimiento: string | null; documento: string; adicional_sfs: boolean }
export interface FormacionFila {
  id: number; tipo: TipoFormacion; descripcion: string; institucion: string; numero: string; fecha: string | null; vence: string | null;
}
export interface DocumentoEmpleado { id: number; tipo: TipoDocEmpleado; nombre: string; ext: string; bytes: number; fecha: string; por: string }

export interface FichaEmpleado {
  datos: Omit<EmpleadoDatos, 'cuenta' | 'salario'> & { id: number; estado: 'activo' | 'baja'; salida: string | null; motivo_salida: string };
  cuenta: string | null; usuario: string; medico: string;
  liquidacion: { id: number; estado: 'calculada' | 'aprobada' | 'pagada' } | null; // nom-8: la última liquidación (la corrida)
  salarios: SalarioHist[]; dependientes: DependienteFila[]; formacion: FormacionFila[]; documentos: DocumentoEmpleado[];
}

export interface Departamento { id: number; nombre: string; empleados: number }
export interface CentroCosto { id: number; codigo: string; nombre: string; empleados: number }
export interface NivelCargo { id: number; nivel: string; minimo: number; maximo: number }
export interface Cargo { id: number; nombre: string; departamento_id: number | null; niveles: NivelCargo[]; empleados: number }
export interface EstructuraNomina { departamentos: Departamento[]; cargos: Cargo[]; centros: CentroCosto[] }
export interface OpcionEnlace { id: number; nombre: string; detalle: string }
export interface EnlacesNomina { usuarios: OpcionEnlace[]; medicos: OpcionEnlace[] }

/** Tamaño de la empresa: la categoría vigente y la que sugieren los datos de hoy (plan §2b). */
export interface SugerenciaCategoria {
  trabajadores: number; ventas: number; desde: string; hasta: string;
  sugerida: CategoriaEmpresa | null; vigente: CategoriaEmpresa | null; cambia: boolean; puedeConfirmar: boolean;
}
export interface ResumenNomina {
  activos: number; bajasMes: number; altasMes: number; costoMensual: number; sinSalario: number;
  porDepartamento: { nombre: string; empleados: number; costo: number }[];
  porTipo: { tipo: TipoEmpleado; empleados: number }[];
  vencimientos: { empleado: string; descripcion: string; vence: string }[];
  /** D5: cuántos vencen cuando quien consulta no ve los nombres (solo ve Nómina) */
  vencenOcultos: number;
  categoria: SugerenciaCategoria;
}

// ---- Cálculos (con su prueba) ----

/** El salario que regía en una fecha: el último del historial con vigencia hasta ese día. */
export function salarioVigente(historial: readonly { monto: number; vigenteDesde: string }[], fecha: string): number | null {
  let r: { monto: number; vigenteDesde: string } | null = null;
  for (const s of historial) if (s.vigenteDesde <= fecha && (!r || s.vigenteDesde > r.vigenteDesde)) r = s;
  return r ? r.monto : null;
}

/** Si un salario cae fuera de la escala del nivel: «bajo», «alto» o null si está dentro o no hay nivel. */
export function fueraDeEscala(monto: number, nivel: { minimo: number; maximo: number } | null): 'bajo' | 'alto' | null {
  if (!nivel) return null;
  if (monto < nivel.minimo) return 'bajo';
  return monto > nivel.maximo ? 'alto' : null;
}

/** Años y meses cumplidos entre el ingreso y una fecha (para antigüedad, prestaciones y vacaciones). */
export function antiguedad(ingreso: string, hasta: string): { anios: number; meses: number } {
  const [a1, m1, d1] = ingreso.split('-').map(Number) as [number, number, number];
  const [a2, m2, d2] = hasta.split('-').map(Number) as [number, number, number];
  let meses = (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  if (meses < 0) meses = 0;
  return { anios: Math.floor(meses / 12), meses: meses % 12 };
}

/** Lo que sale cada vez: «2 años y 3 meses», «5 meses», «Menos de un mes». */
export function textoAntiguedad(a: { anios: number; meses: number }): string {
  const p = (n: number, s: string, pl: string) => `${n} ${n === 1 ? s : pl}`;
  if (!a.anios && !a.meses) return 'Menos de un mes';
  if (!a.anios) return p(a.meses, 'mes', 'meses');
  return a.meses ? `${p(a.anios, 'año', 'años')} y ${p(a.meses, 'mes', 'meses')}` : p(a.anios, 'año', 'años');
}

/** Cuenta enmascarada para la pantalla: solo los 4 últimos dígitos. */
export const cuentaVisible = (ultimos4: string | null | undefined) => (ultimos4 ? `•••• ${ultimos4}` : null);

/** CON-008 (hon-4c2): lo que manda la web para cada fila y cada pieza de la estructura. */
export type DependienteEntrada = z.input<typeof dependienteSchema>;
export type FormacionEntrada = z.input<typeof formacionSchema>;
export type EstructuraEntrada = z.input<typeof departamentoSchema> | z.input<typeof cargoSchema> | z.input<typeof centroCostoSchema>;

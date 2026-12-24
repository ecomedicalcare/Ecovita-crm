import { z } from 'zod';
import { documentoFiscal } from './finanzas-contactos.js';
import type { MedicoArs } from './honorarios-ars.js';

/**
 * Honorarios médicos hon-1 (docs/propuesta-hon1.md, H1–H12, aprobada por Carlos el 16-dic-2026): las reglas de quién
 * cobra cuánto. La base es lo cobrado sin ITBIS con el descuento repartido (plan-nomina §8a); el cálculo de cada parte es
 * hon-2. Aquí viven los esquemas y lo puro: qué regla se aplica (H2) y cuánto da (H3).
 */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export const ROLES_HONORARIO = ['realiza', 'informa', 'asiste'] as const;
export type RolHonorario = (typeof ROLES_HONORARIO)[number];
export const NOMBRE_ROL: Record<RolHonorario, string> = { realiza: 'Lo realiza', informa: 'Lo informa', asiste: 'Asiste' };
export const MODELOS_HONORARIO = ['porcentaje', 'fijo', 'mixto'] as const;
export type ModeloHonorario = (typeof MODELOS_HONORARIO)[number];
export const NOMBRE_MODELO: Record<ModeloHonorario, string> = { porcentaje: 'Porcentaje', fijo: 'Monto fijo por estudio', mixto: 'Fijo más porcentaje' };
export const ALCANCES_HONORARIO = ['todo', 'especialidad', 'familia', 'servicio'] as const;
export type AlcanceHonorario = (typeof ALCANCES_HONORARIO)[number];
export const NOMBRE_ALCANCE: Record<AlcanceHonorario, string> = { todo: 'Todo', especialidad: 'Especialidad', familia: 'Familia', servicio: 'Servicio' };

const id = z.number().int().positive();
const plata = z.number({ message: 'Escribe el monto.' }).min(0, 'No puede ser negativo.').max(9_999_999, 'El monto pasa de RD$ 9,999,999.00.');
const pct = z.number({ message: 'Escribe el porcentaje.' }).min(0, 'Entre 0 y 100.').max(100, 'Entre 0 y 100.');

export const reglaHonorarioSchema = z.object({
  id: id.optional(),
  medico_id: id.nullable().default(null),
  alcance: z.enum(ALCANCES_HONORARIO, { message: 'Elige a qué se aplica.' }),
  especialidad_id: id.nullable().default(null),
  categoria_id: id.nullable().default(null),
  item_id: id.nullable().default(null),
  rol: z.enum(ROLES_HONORARIO).default('realiza'),
  modelo: z.enum(MODELOS_HONORARIO).default('porcentaje'),
  porcentaje: pct.nullable().default(null),
  fijo: plata.nullable().default(null),
  descontar_insumos: z.boolean().default(false),
  desde: z.string().regex(FECHA, 'Elige desde cuándo.'),
}).superRefine((r, c) => {
  const falta = (campo: string, message: string) => c.addIssue({ code: 'custom', path: [campo], message });
  if (r.alcance === 'especialidad' && !r.especialidad_id) falta('especialidad_id', 'Elige la especialidad.');
  if (r.alcance === 'especialidad' && r.medico_id) falta('alcance', 'La regla por especialidad es de la tabla de la clínica.');
  if (r.alcance === 'familia' && !r.categoria_id) falta('categoria_id', 'Elige la familia.');
  if (r.alcance === 'servicio' && !r.item_id) falta('item_id', 'Elige el servicio.');
  if (r.modelo !== 'fijo' && r.porcentaje == null) falta('porcentaje', 'Escribe el porcentaje.');
  if (r.modelo !== 'porcentaje' && r.fijo == null) falta('fijo', 'Escribe el monto fijo.');
}).transform((r) => ({
  ...r,
  especialidad_id: r.alcance === 'especialidad' ? r.especialidad_id : null,
  categoria_id: r.alcance === 'familia' ? r.categoria_id : null,
  item_id: r.alcance === 'servicio' ? r.item_id : null,
  porcentaje: r.modelo === 'fijo' ? null : r.porcentaje,
  fijo: r.modelo === 'porcentaje' ? null : r.fijo,
}));
export type ReglaHonorarioEntrada = z.input<typeof reglaHonorarioSchema>;

/** H3 escalonado: desde el estudio `desde` del período, los porcentajes suben `puntos`. */
export const tramoSchema = z.object({
  desde: z.number().int().min(2, 'El tramo empieza desde el estudio 2.').max(100_000),
  puntos: z.number().min(0.5, 'Sube al menos medio punto.').max(50, 'Sube hasta 50 puntos.'),
});
export type TramoHonorario = z.infer<typeof tramoSchema>;
export const acuerdoHonorarioSchema = z.object({
  medico_id: id,
  cobra: z.boolean().default(true),
  persona: z.enum(['fisica', 'sociedad']).default('fisica'),
  rnc: z.string().trim().max(20).nullable().default(null).transform((v) => v || null),
  emite_comprobante: z.boolean().default(false),
  tramos: z.array(tramoSchema).max(5, 'Hasta 5 tramos.').default([]),
  minimo_mes: plata.nullable().default(null),
  notas: z.string().trim().max(500).nullable().default(null).transform((v) => v || null),
  desde: z.string().regex(FECHA, 'Elige desde cuándo.'),
}).superRefine((a, c) => {
  if (a.persona === 'sociedad' && !a.rnc) c.addIssue({ code: 'custom', path: ['rnc'], message: 'Escribe el RNC de la sociedad.' });
  // FRM-008: el RNC (o la cédula) con su dígito verificador, igual que en Contactos
  const fiscal = a.rnc ? documentoFiscal(a.rnc) : null;
  if (fiscal && !fiscal.ok) c.addIssue({ code: 'custom', path: ['rnc'], message: `${fiscal.motivo}.` });
  const d = a.tramos.map((t) => t.desde);
  if (new Set(d).size !== d.length) c.addIssue({ code: 'custom', path: ['tramos'], message: 'Dos tramos empiezan en el mismo estudio.' });
});
export type AcuerdoHonorarioEntrada = z.input<typeof acuerdoHonorarioSchema>;

/** Una regla como la guarda la base (vigente en la fecha que se pidió). */
export interface ReglaHonorario {
  id: number; medico_id: number | null; alcance: AlcanceHonorario; especialidad_id: number | null; categoria_id: number | null;
  item_id: number | null; rol: RolHonorario; modelo: ModeloHonorario; porcentaje: number | null; fijo: number | null;
  descontar_insumos: boolean; desde: string; hasta: string | null;
}
/** Lo que se cobra: el médico (y su especialidad), el servicio (y su familia) y el rol. */
export interface ServicioCobrado { medico_id: number; especialidad_id: number | null; item_id: number | null; categoria_id: number | null; rol: RolHonorario }
export interface ReglaAplicada { regla: ReglaHonorario; nivel: number; motivo: string }

/**
 * H2: gana la regla más precisa. 1 médico + servicio · 2 médico + familia · 3 médico (todo) · 4 clínica + servicio ·
 * 5 clínica + familia · 6 clínica + especialidad del médico · 7 clínica (todo). Sin regla para ese rol, no cobra (H4).
 */
const NIVELES: { medico: boolean; alcance: AlcanceHonorario; motivo: string }[] = [
  { medico: true, alcance: 'servicio', motivo: 'Excepción del médico para este servicio' },
  { medico: true, alcance: 'familia', motivo: 'Excepción del médico para esta familia' },
  { medico: true, alcance: 'todo', motivo: 'Regla general del médico' },
  { medico: false, alcance: 'servicio', motivo: 'Tabla de la clínica para este servicio' },
  { medico: false, alcance: 'familia', motivo: 'Tabla de la clínica para esta familia' },
  { medico: false, alcance: 'especialidad', motivo: 'Tabla de la clínica para su especialidad' },
  { medico: false, alcance: 'todo', motivo: 'Regla general de la clínica' },
];
export function reglaAplicable(reglas: ReglaHonorario[], s: ServicioCobrado): ReglaAplicada | null {
  for (const [i, n] of NIVELES.entries()) {
    const r = reglas.find((x) => x.rol === s.rol && x.alcance === n.alcance && (n.medico ? x.medico_id === s.medico_id : x.medico_id === null)
      && (n.alcance !== 'servicio' || (s.item_id != null && x.item_id === s.item_id))
      && (n.alcance !== 'familia' || (s.categoria_id != null && x.categoria_id === s.categoria_id))
      && (n.alcance !== 'especialidad' || (s.especialidad_id != null && x.especialidad_id === s.especialidad_id)));
    if (r) return { regla: r, nivel: i + 1, motivo: n.motivo };
  }
  return null;
}

/** H3 escalonado: cuántos puntos se suman al estudio número `n` del período. */
export function puntosTramo(tramos: TramoHonorario[], n: number): number {
  return tramos.filter((t) => n >= t.desde).reduce((m, t) => Math.max(m, t.puntos), 0);
}

/** H3: el monto de una regla sobre la base cobrada (sin ITBIS, ya con el descuento repartido), redondeado a centavos. */
export function montoHonorario(r: Pick<ReglaHonorario, 'modelo' | 'porcentaje' | 'fijo'>, base: number, cantidad = 1, puntosExtra = 0): number {
  const p = r.modelo === 'fijo' ? 0 : Math.min(100, (r.porcentaje ?? 0) + puntosExtra);
  const f = r.modelo === 'porcentaje' ? 0 : (r.fijo ?? 0) * cantidad;
  return Math.round((base * p / 100 + f) * 100) / 100;
}

/** «40 %», «RD$ 300 por estudio» o «RD$ 300 + 10 %». */
export function textoRegla(r: Pick<ReglaHonorario, 'modelo' | 'porcentaje' | 'fijo'>): string {
  const rd = (v: number) => `RD$ ${v.toLocaleString('es-DO', { maximumFractionDigits: 2 })}`;
  if (r.modelo === 'porcentaje') return `${r.porcentaje} %`;
  if (r.modelo === 'fijo') return `${rd(r.fijo ?? 0)} por estudio`;
  return `${rd(r.fijo ?? 0)} + ${r.porcentaje} %`;
}

// ── Lo que lee la pantalla (hon-1a) ────────────────────────────────────────────────────────────────────────────────
export interface ReglaHonorarioFila extends ReglaHonorario { objeto: string }
export interface AcuerdoHonorario {
  id: number; medico_id: number; cobra: boolean; persona: 'fisica' | 'sociedad'; rnc: string | null; emite_comprobante: boolean;
  tramos: TramoHonorario[]; minimo_mes: number | null; notas: string | null; desde: string; hasta: string | null;
}
export interface MedicoHonorarios {
  medico_id: number; nombre: string; especialidad_id: number | null; especialidad: string | null;
  /** propio: tiene acuerdo o excepciones · clinica: usa la tabla · no_cobra (H7) */
  estado: 'propio' | 'clinica' | 'no_cobra'; acuerdo: AcuerdoHonorario | null; excepciones: number;
}
export interface DatosHonorarios {
  clinica: ReglaHonorarioFila[]; medicos: MedicoHonorarios[]; excepciones: ReglaHonorarioFila[];
  especialidades: { id: number; nombre: string }[]; familias: { id: number; nombre: string }[];
  servicios: { id: number; nombre: string; categoria_id: number | null }[]; ars: { id: number; nombre: string }[];
  /** hon-2a (A1): quién le factura a cada ARS, por médico */
  medico_ars: MedicoArs[];
  editar: boolean; hoy: string;
}
export interface HistorialHonorarios { acuerdos: AcuerdoHonorario[]; reglas: ReglaHonorarioFila[] }

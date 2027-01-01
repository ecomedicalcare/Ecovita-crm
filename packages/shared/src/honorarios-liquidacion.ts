import { z } from 'zod';
import { MESES } from './finanzas-fiscal.js';

/**
 * Liquidación de honorarios (hon-3a, L1–L12 de docs/propuesta-hon3.md, aprobadas por Carlos el 16-dic-2026). Una por
 * médico y mes (L1). Congela sus partes (L2); lo que llega tarde a un mes liquidado entra como ajuste (L3); si el mes
 * queda bajo el mínimo del acuerdo se completa (L4); ajustes manuales con motivo (L7) y objeciones del médico (L6). La
 * retención (L8) es la vigente al calcular y hon-3b la confirma a la fecha del pago, con la compra y el pago (L9, L10).
 */
export const ESTADOS_LIQ = ['borrador', 'calculada', 'aprobada', 'pagada', 'anulada'] as const;
export type EstadoLiquidacion = (typeof ESTADOS_LIQ)[number];
export const NOMBRE_ESTADO_LIQ: Record<EstadoLiquidacion, string> = {
  borrador: 'Borrador', calculada: 'Calculada', aprobada: 'Aprobada', pagada: 'Pagada', anulada: 'Anulada',
};
export const ESTADOS_OBJECION = ['pendiente', 'ajustada', 'se_mantiene'] as const;
export type EstadoObjecion = (typeof ESTADOS_OBJECION)[number];
export const NOMBRE_OBJECION: Record<EstadoObjecion, string> = { pendiente: 'Pendiente', ajustada: 'Se ajustó', se_mantiene: 'Se mantiene' };

const MES = /^\d{4}-(?:0[1-9]|1[0-2])$/;
/** «2026-11» → «noviembre de 2026». */
export const nombreMesLiq = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1] ?? ''} de ${mes.slice(0, 4)}`;
/** El mes anterior al de `hoy` («2026-12-16» → «2026-11»). */
export function mesAnterior(hoy: string): string {
  const a = Number(hoy.slice(0, 4)), m = Number(hoy.slice(5, 7));
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}
/** Último día del mes («2026-02» → «2026-02-28»). */
export function finDeMes(mes: string): string {
  const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0));
  return d.toISOString().slice(0, 10);
}
export const numeroLiq = (id: number) => `LH-${String(id).padStart(5, '0')}`;

const motivo = z.string({ message: 'Escribe el motivo.' }).trim().min(3, 'Escribe el motivo.').max(500, 'Hasta 500 caracteres.');
export const calcularMesSchema = z.object({
  mes: z.string().regex(MES, 'Elige el mes.'),
  medico_id: z.number().int().positive().optional(),
});
export const ajusteLiqSchema = z.object({
  liquidacion_id: z.number().int().positive(),
  monto: z.number({ message: 'Escribe el monto.' }).refine((n) => n !== 0, 'El ajuste no puede ser cero.')
    .refine((n) => Math.abs(n) <= 9_999_999, 'Monto demasiado alto.'),
  motivo,
});
export const objecionLiqSchema = z.object({
  liquidacion_id: z.number().int().positive(),
  estudio: z.string().trim().max(200).nullable().default(null).transform((v) => v || null),
  motivo,
});
export const resolverObjecionSchema = z.object({
  id: z.number().int().positive(),
  estado: z.enum(['ajustada', 'se_mantiene'], { message: 'Elige cómo se resolvió.' }),
  resolucion: motivo,
  monto: z.number().nullable().default(null),
}).superRefine((x, c) => {
  if (x.estado === 'ajustada' && (!x.monto || Math.abs(x.monto) > 9_999_999)) c.addIssue({ code: 'custom', path: ['monto'], message: 'Escribe el monto del ajuste.' });
});
export const anularLiqSchema = z.object({ id: z.number().int().positive(), motivo });
export type AjusteLiqEntrada = z.input<typeof ajusteLiqSchema>;
export type ObjecionLiqEntrada = z.input<typeof objecionLiqSchema>;
export type ResolverObjecionEntrada = z.input<typeof resolverObjecionSchema>;

export interface ParteLiquidada {
  id: number; parte: string; fecha: string; servicio: string; origen: 'paciente' | 'ars'; ars: string | null; base: number; insumos: number;
  honorario: number; motivo: string; ajuste: boolean; excluida: boolean;
}
export interface LineaLiqHonorario {
  id: number; tipo: 'ajuste' | 'objecion'; monto: number | null; motivo: string; estudio: string | null; estado: EstadoObjecion | null;
  resolucion: string | null; objecion_id: number | null; creado: string; por: string;
  /** hon-4b: la objeción la hizo el médico desde «Mis honorarios». */
  por_medico?: boolean;
}
export interface TotalesLiqHonorario {
  produccion: number; ajustes_previos: number; minimo: number | null; complemento: number; manuales: number; bruto: number;
  retencion_pct: number; retencion: number; neto: number;
}
export interface FilaLiqHonorario extends TotalesLiqHonorario {
  id: number; numero: string; medico_id: number; medico: string; mes: string; hasta: string; estado: EstadoLiquidacion;
  persona: 'fisica' | 'sociedad'; rnc: string | null; emite_comprobante: boolean; objeciones: number; calculada_por: number | null;
  /** hon-3b: el comprobante (del médico o B11 de la clínica) y lo pagado de su compra. */
  ncf: string | null; ncf_origen: 'medico' | 'clinica' | null; compra_id: number | null; pagado: number;
  /** hon-4b (P8): el médico la marcó conforme en su portal (no hace falta para aprobar). */
  conforme?: boolean;
}
export interface DetalleLiqHonorario extends FilaLiqHonorario {
  partes: ParteLiquidada[]; lineas: LineaLiqHonorario[]; calculo: string; aprobacion: string | null; anulacion: string | null;
  /** Por qué quien mira no puede aprobarla (null si puede). */
  no_aprueba: string | null; gestiona: boolean;
  /** hon-4c2 (CON-002/003): anular una aprobada pide «Aprobar nómina»; enviar el comprobante de pago, gestionar o «Pagar nómina». */
  aprueba: boolean; paga: boolean;
  /** hon-3b: la compra del médico, por qué no se puede pagar y la retención a la fecha de hoy (L8). */
  compra: import('./honorarios-liq-pago.js').CompraLiq | null; no_paga: string | null; tasa_hoy: number | null;
}
export interface DatosLiqHonorarios { mes: string; hoy: string; filas: FilaLiqHonorario[]; gestiona: boolean; aprueba: boolean }

const r2 = (n: number) => Math.round(n * 100) / 100;
/**
 * Los totales (L4, L7, L8). El mínimo se compara con lo del mes (sin los ajustes de meses anteriores). A la sociedad no se
 * le retiene; a la persona física, la tasa sobre el bruto (si es positivo).
 */
export function totalesLiqHonorario(x: { produccion: number; ajustes_previos: number; minimo: number | null; manuales: number;
  persona: 'fisica' | 'sociedad'; tasa: number }): TotalesLiqHonorario {
  const complemento = x.minimo && x.minimo > x.produccion ? r2(x.minimo - Math.max(0, x.produccion)) : 0;
  const bruto = r2(x.produccion + complemento + x.ajustes_previos + x.manuales);
  const retencion_pct = x.persona === 'fisica' ? x.tasa : 0;
  const retencion = bruto > 0 ? r2((bruto * retencion_pct) / 100) : 0;
  return { produccion: r2(x.produccion), ajustes_previos: r2(x.ajustes_previos), minimo: x.minimo, complemento, manuales: r2(x.manuales), bruto,
    retencion_pct, retencion, neto: r2(bruto - retencion) };
}

/** Por qué no se puede aprobar (null si se puede): L5, otra persona; sin objeciones pendientes; mes cerrado y total positivo. */
export function motivoNoAprobarLiq(l: Pick<FilaLiqHonorario, 'estado' | 'calculada_por' | 'objeciones' | 'bruto'>, uid: number, aprueba: boolean): string | null {
  if (l.estado === 'borrador') return 'El mes no ha terminado: recalcúlela cuando termine.';
  if (l.estado !== 'calculada') return 'Ya no está calculada.';
  if (!aprueba) return 'Aprobar pide el permiso «Aprobar nómina».';
  if (l.calculada_por === uid) return 'La aprueba otra persona, no quien la calculó.';
  if (l.objeciones > 0) return 'Tiene objeciones pendientes: resuélvelas primero.';
  if (!(l.bruto > 0)) return 'El total no es positivo: no hay nada que pagar.';
  return null;
}

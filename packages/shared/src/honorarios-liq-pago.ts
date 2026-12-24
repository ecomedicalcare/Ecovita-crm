import { z } from 'zod';
import { ncfGastoValido } from './tesoreria.js';

/**
 * Comprobante, compra y pago de una liquidación de honorarios (hon-3b, L8–L10 de docs/propuesta-hon3.md, aprobadas por
 * Carlos el 16-dic-2026). Al aprobar se fija el comprobante: el NCF del médico (B01 o E31) si él lo emite, o un B11 de la
 * clínica si es persona física sin comprobante. Con él se crea la compra del médico y su asiento. Se paga desde la
 * liquidación o desde Compras; la retención se confirma con la tasa vigente a la fecha del pago.
 */
export const SERIES_NCF_MEDICO = ['B01', 'E31'] as const;
/** Tipo de retención de ISR del 606 para honorarios por servicios independientes. */
export const ISR_TIPO_HONORARIOS = '02';

/** El NCF que escribe quien aprueba cuando el médico emite su comprobante (L9). Null si es válido. */
export function errorNcfMedico(ncf: string): string | null {
  const n = ncf.replace(/\s+/g, '').toUpperCase();
  if (!n) return 'Escribe el NCF del comprobante del médico.';
  if (!ncfGastoValido(n)) return 'El NCF no es válido: B + 10 dígitos o E + 12 dígitos.';
  if (!(SERIES_NCF_MEDICO as readonly string[]).includes(n.slice(0, 3))) return 'El comprobante del médico es B01 (crédito fiscal) o E31 (e-CF de crédito fiscal).';
  return null;
}

export const aprobarLiqSchema = z.object({
  id: z.number().int().positive(),
  ncf: z.string().trim().max(20).optional(),
  confirmar_duplicado: z.boolean().optional(),
});
export type AprobarLiqEntrada = z.input<typeof aprobarLiqSchema>;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export const pagarLiqSchema = z.object({
  id: z.number().int().positive(),
  monto: z.number({ message: 'Escribe el monto.' }).positive('Escribe el monto.'),
  fecha: z.string().regex(FECHA, 'Elige la fecha del pago.'),
  origen: z.string().regex(/^(caja|banco):\d+$/, 'Elige de qué caja o banco sale el dinero.'),
  forma: z.string().regex(/^0[1-7]$/).optional(),
  referencia: z.string().trim().max(120).optional(),
  /** L8: la tasa de la fecha del pago es otra; quien paga ya vio el aviso y acepta el nuevo neto. */
  confirmar_tasa: z.boolean().optional(),
});
export type PagarLiqEntrada = z.input<typeof pagarLiqSchema>;

/** La compra del médico vista desde la liquidación. */
export interface CompraLiq { id: number; numero: string; estado: string; a_pagar: number; pagado: number; saldo: number; asiento: string }

/** Por qué no se puede pagar (null si se puede). */
export function motivoNoPagarLiq(l: { estado: string; compra: CompraLiq | null }, paga: boolean): string | null {
  if (!paga) return 'Pagar pide el permiso «Pagar nómina».';
  if (l.estado === 'pagada') return 'Ya está pagada.';
  if (l.estado !== 'aprobada') return 'Se paga después de aprobarla.';
  if (!l.compra || l.compra.estado === 'anulada') return 'No tiene compra: anúlela y vuelva a calcularla.';
  if (!(l.compra.saldo > 0)) return 'No tiene saldo por pagar.';
  return null;
}

/** L8: el nuevo neto si cambia la tasa antes del primer pago. */
export function retencionNueva(bruto: number, persona: 'fisica' | 'sociedad', tasa: number) {
  const pct = persona === 'fisica' ? tasa : 0, retencion = bruto > 0 ? Math.round(bruto * pct) / 100 : 0;
  return { retencion_pct: pct, retencion, neto: Math.round((bruto - retencion) * 100) / 100 };
}

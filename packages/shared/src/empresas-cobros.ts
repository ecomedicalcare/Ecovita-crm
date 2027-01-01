import { z } from 'zod';

/**
 * Factura, cobro y estado de cuenta de una empresa (empresas-6, plan-empresas §7). La factura consolidada es un documento
 * de Ventas a nombre del contacto de la empresa que junta a los empleados atendidos en sus jornadas (por una jornada o por
 * mes), con la orden de compra del cliente y un anexo por empleado. El cobro, el recibo y el e-CF son los de Ventas.
 */
export type EstadoFacturaEmpresa = 'borrador' | 'por_cobrar' | 'parcial' | 'pagada' | 'vencida' | 'anulada';
export interface FacturaEmpresa {
  id: number; numero: string; ncf: string; fecha: string; vence: string | null; moneda: string;
  total: number; pagado: number; saldo: number; estado: EstadoFacturaEmpresa;
  /** Empleados que cobra (0 si no salió de una jornada): con ellos se arma el anexo. */
  empleados: number;
}

/** Indicadores de dinero (plan §4): facturado, cobrado, por cobrar con antigüedad y ticket por empleado. */
export interface KpiDinero {
  facturado_anio: number; facturado_mes: number; cobrado_anio: number; por_cobrar: number;
  tramos: { por_vencer: number; d0_30: number; d31_60: number; d60: number };
  /** Facturado en el año ÷ empleados facturados en el año (null si no hubo). */
  ticket_empleado: number | null;
}

/** Empleados atendidos y aún sin facturar, agrupados por jornada (para elegir qué facturar). */
export interface PendienteFacturar {
  jornada_id: number; nombre: string; fecha: string; servicio: string; item_id: number | null;
  tipo_examen: string; tipo_nombre: string; atendidos: number;
  /** Precio del catálogo del servicio: el que se cobra cuando la empresa no tiene tarifa para él. */
  precio_catalogo: number;
}

export const facturarSchema = z.object({
  modo: z.enum(['jornada', 'mes']),
  jornada_id: z.coerce.number().int().min(0).default(0),
  mes: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Elige el mes.').or(z.literal('')).default(''),
  orden_compra: z.string().trim().max(60).default(''),
  notas: z.string().trim().max(800).default(''),
}).superRefine((d, c) => {
  if (d.modo === 'jornada' && !d.jornada_id) c.addIssue({ code: 'custom', path: ['jornada_id'], message: 'Elige la jornada.' });
  if (d.modo === 'mes' && !d.mes) c.addIssue({ code: 'custom', path: ['mes'], message: 'Elige el mes.' });
});
export type DatosFacturar = z.infer<typeof facturarSchema>;

/** Recordatorio de cobro por correo: a quién, asunto y mensaje (con variables que se rellenan al enviar). */
export const recordatorioSchema = z.object({
  destino: z.string().trim().email('Escribe un correo válido.').max(160),
  asunto: z.string().trim().min(3, 'Escribe el asunto.').max(200),
  cuerpo: z.string().trim().min(10, 'Escribe el mensaje.').max(4000),
});
export type DatosRecordatorio = z.infer<typeof recordatorioSchema>;

/** Variables del recordatorio; {detalle} es la lista de facturas abiertas. */
export const VARIABLES_COBRO = ['{empresa}', '{saldo}', '{vencido}', '{detalle}', '{centro}', '{telefono_centro}'] as const;
export const COBRO_DEF = {
  asunto: 'Estado de cuenta de {empresa} — {centro}',
  cuerpo: 'Saludos, {empresa}:\n\nLe recordamos que tiene un saldo pendiente de {saldo} con {centro}, de los cuales {vencido} ya está vencido.\n\n'
    + '{detalle}\n\nSi ya realizó el pago, por favor ignore este mensaje o envíenos el comprobante.\n\nGracias por su confianza.\n{centro}\n{telefono_centro}',
};

/** Tasa de aceptación de las cotizaciones: aceptadas o facturadas entre las que ya se decidieron (sin abiertas ni anuladas). */
export function tasaAceptacion(estados: string[]): number | null {
  const decididas = estados.filter((e) => ['aceptada', 'facturada', 'vencida'].includes(e));
  if (!decididas.length) return null;
  return Math.round((decididas.filter((e) => e !== 'vencida').length / decididas.length) * 100);
}

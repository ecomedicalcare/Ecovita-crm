import { z } from 'zod';
import type { FacturaEmpresa, KpiDinero } from './empresas-cobros.js';

/**
 * Tarifario y cotizaciones de una empresa (empresas-5, plan-empresas §7). El tarifario da el precio pactado de cada
 * servicio del catálogo, opcionalmente por tipo de examen y con precios por volumen («desde» N empleados). La cotización
 * es un documento de Ventas (tipo 'cotizacion') ligado al contacto de la empresa; el cliente la acepta por su enlace.
 */
export interface TarifaFila {
  id: number; item_id: number; servicio: string; tipo_examen: string; tipo_nombre: string; desde: number; precio: number;
  /** Precio del catálogo, para comparar (el descuento pactado). */
  precio_catalogo: number; notas: string;
}

export const tarifaSchema = z.object({
  item_id: z.coerce.number().int().positive('Elige el servicio.'),
  tipo_examen: z.string().max(40).default(''),
  desde: z.coerce.number().int().min(1, 'La cantidad mínima es 1.').max(100000),
  precio: z.coerce.number().min(0, 'El precio no puede ser negativo.').max(10_000_000),
  notas: z.string().trim().max(300).default(''),
});
export type DatosTarifa = z.infer<typeof tarifaSchema>;

/** Una línea de la cotización: el servicio (y tipo de examen) y para cuántos empleados; el precio sale del tarifario. */
export const cotizarSchema = z.object({
  lineas: z.array(z.object({
    item_id: z.number().int().positive(),
    tipo_examen: z.string().max(40).default(''),
    cantidad: z.number().int().min(1, 'La cantidad mínima es 1.').max(100000),
  })).min(1, 'Elige al menos un servicio.').max(30),
  notas: z.string().trim().max(1000).default(''),
});
export type DatosCotizar = z.infer<typeof cotizarSchema>;

export type EstadoCotizacion = 'abierta' | 'aceptada' | 'facturada' | 'vencida' | 'anulada';
export interface CotizacionEmpresa {
  id: number; numero: string; fecha: string; vence: string | null; total: number; moneda: string; estado: EstadoCotizacion;
  aceptada_en: string | null; aceptada_nombre: string; lineas: number; token: string;
}
export interface FinanzasEmpresa {
  tarifas: TarifaFila[]; cotizaciones: CotizacionEmpresa[]; empleados: number;
  tipos: { clave: string; nombre: string }[];
  /** empresas-6: facturas de la empresa, indicadores de dinero y lo atendido aún sin facturar. */
  facturas: FacturaEmpresa[]; kpi: KpiDinero; por_facturar: number;
  /** Contacto de la empresa en Finanzas (null hasta la primera cotización o factura), su correo y crédito. */
  contacto: { id: number; correo: string; dias_credito: number } | null;
  correo_empresa: string; recordado_en: string | null;
  perm: { tarifario: boolean; cotizar: boolean; facturar: boolean; recordar: boolean };
}

/** Precio que aplica a una cantidad: la fila con el «desde» más alto que no la pasa (null si ninguna aplica). */
export function precioPorVolumen(filas: { desde: number; precio: number }[], cantidad: number): number | null {
  let mejor: { desde: number; precio: number } | null = null;
  for (const f of filas) if (f.desde <= cantidad && (!mejor || f.desde > mejor.desde)) mejor = f;
  return mejor ? mejor.precio : null;
}

/** Aceptación pública de una cotización (enlace del correo): nombre, cédula o pasaporte y la casilla «Acepto». */
export const aceptarCotizacionSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{32,64}$/, 'El enlace no es válido.'),
  nombre: z.string().trim().min(5, 'Escribe tu nombre completo.').max(120),
  documento: z.string().trim().min(5, 'Escribe tu cédula o pasaporte.').max(30),
  acepto: z.literal(true, { errorMap: () => ({ message: 'Marca «Acepto la cotización».' }) }),
});

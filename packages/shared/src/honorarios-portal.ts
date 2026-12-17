import { z } from 'zod';
import type { EstadoLiquidacion, LineaLiqHonorario, ParteLiquidada, TotalesLiqHonorario } from './honorarios-liquidacion.js';

/**
 * Portal «Mis honorarios» (hon-4b, P7–P9 aprobadas por Carlos el 17-dic-2026). El médico vinculado a su usuario ve solo lo
 * suyo: lo estimado del mes en curso, sus liquidaciones (con sus comprobantes) y sus constancias de retención. De cada
 * paciente ve solo las iniciales. Antes de que se apruebe puede objetar una línea, o marcar la liquidación «Conforme».
 */

/** «María José Pérez» → «M. J. P.»: lo justo para reconocer el estudio sin exponer el nombre (P7). */
export function inicialesPaciente(nombre: string | null | undefined, apellido?: string | null): string {
  const letras = `${nombre ?? ''} ${apellido ?? ''}`.trim().split(/\s+/).filter(Boolean).map((p) => p.charAt(0).toLocaleUpperCase('es'));
  return letras.length ? letras.slice(0, 4).map((l) => `${l}.`).join(' ') : '—';
}

/** Qué le impide al médico objetar: solo antes de aprobar (como la objeción que anota la administración, hon-3a). */
export function motivoNoObjetarMia(estado: EstadoLiquidacion): string | null {
  if (estado === 'anulada') return 'Esta liquidación está anulada.';
  if (estado === 'aprobada' || estado === 'pagada') return 'Ya está aprobada: si algo no cuadra, hable con la administración.';
  return null;
}

/** Qué le impide marcarla «Conforme» (P8): anulada, ya marcada o con objeciones suyas sin resolver. */
export function motivoNoConforme(l: { estado: EstadoLiquidacion; conforme_en: string | null; mias_pendientes: number }): string | null {
  if (l.estado === 'anulada') return 'Esta liquidación está anulada.';
  if (l.conforme_en) return 'Ya la marcó conforme.';
  if (l.mias_pendientes > 0) return 'Tiene objeciones sin resolver: espere la respuesta de la administración.';
  return null;
}

const motivo = z.string({ message: 'Escriba qué no cuadra.' }).trim().min(3, 'Escriba qué no cuadra.').max(500, 'Hasta 500 caracteres.');
export const objetarMiaSchema = z.object({
  liquidacion_id: z.number().int().positive(),
  parte_id: z.number().int().positive().nullable().default(null),
  motivo,
});
export const conformeSchema = z.object({ id: z.number().int().positive() });
export type ObjetarMiaEntrada = z.input<typeof objetarMiaSchema>;

/** Una línea de lo estimado del mes. */
export interface FilaMiEstimado {
  id: string; fecha: string; servicio: string; paciente: string; origen: 'paciente' | 'ars'; ars: string | null; base: number;
  insumos: number; honorario: number; motivo: string; excluida: string | null;
}
/** «Este mes (estimado)»: lo cobrado desde el día 1 hasta hoy, con las reglas y el acuerdo vigentes. */
export interface MiEstimado {
  medico: string | null; mes: string; desde: string; hasta: string; filas: FilaMiEstimado[];
  total: { base: number; honorario: number; estudios: number };
}

export interface FilaMiLiq {
  id: number; numero: string; mes: string; estado: EstadoLiquidacion; bruto: number; retencion: number; neto: number; pagado: number;
  conforme_en: string | null; mias_pendientes: number; ncf: string | null;
}
export interface MisLiquidaciones { medico: string | null; filas: FilaMiLiq[] }

export type ParteMia = ParteLiquidada & { paciente: string };
export type LineaMia = LineaLiqHonorario & { por_medico: boolean; parte_id: number | null };
export interface DetalleMiLiq extends FilaMiLiq, TotalesLiqHonorario {
  medico: string; persona: 'fisica' | 'sociedad'; partes: ParteMia[]; lineas: LineaMia[]; no_objetar: string | null; no_conforme: string | null; con_pago: boolean;
}

/** Los años con liquidaciones pagadas (cada una cuenta en el año de su primer pago, como el IR-17). */
export interface MisConstancias { medico: string | null; anios: { anio: number; liquidaciones: number; retencion: number }[] }

import { z } from 'zod';

/**
 * hon-2a (A1, A2, A4 de docs/investigacion-honorarios-ars.md, aprobadas por Carlos el 16-dic-2026): quién le factura a
 * cada ARS lo que hace cada médico. El dato es «médico × ARS»: un médico puede facturarle él mismo a una ARS (con su código
 * de prestador) y dejar que la clínica le facture a otra. Sin fila, factura la clínica.
 */
export const QUIEN_FACTURA = ['clinica', 'medico'] as const;
export type QuienFactura = (typeof QUIEN_FACTURA)[number];
export const NOMBRE_QUIEN: Record<QuienFactura, string> = { clinica: 'La clínica', medico: 'El médico' };

export const medicoArsSchema = z.object({
  medico_id: z.number().int().positive(),
  ars_id: z.number().int().positive('Elige la ARS.'),
  codigo: z.string().trim().max(30, 'El código tiene hasta 30 caracteres.').nullable().default(null).transform((v) => v || null),
  factura: z.enum(QUIEN_FACTURA),
});
export type MedicoArsEntrada = z.input<typeof medicoArsSchema>;
export interface MedicoArs { medico_id: number; ars_id: number; ars: string; codigo: string | null; factura: QuienFactura }

/** Días que un reclamo puede quedar «por reclamar» antes de contar como «la clínica no lo envió». */
export const DIAS_SIN_ENVIAR = 45;
/** Mínimo de citas para sugerir, y la proporción que hace falta para decidir hacia un lado. */
export const MIN_CITAS_SUGERENCIA = 3;
const CORTE = 0.8;

/**
 * A2: lo que dicen los datos. La clínica crea el reclamo de cada cita con cobertura al completarla; lo que distingue
 * quién factura es si la clínica lo **envió** a la ARS en un lote (reclamado, pagado o glosado) o lo dejó sin enviar.
 * Con pocos datos o mezclado no sugiere nada: lo decide una persona.
 */
export function sugerirQuien(enviadas: number, sinEnviar: number): QuienFactura | null {
  const t = enviadas + sinEnviar;
  if (t < MIN_CITAS_SUGERENCIA) return null;
  if (enviadas / t >= CORTE) return 'clinica';
  if (sinEnviar / t >= CORTE) return 'medico';
  return null;
}

/**
 * A4: cobro doble o dinero sin reclamar.
 * - doble: el médico factura él mismo y la clínica también le envió a la ARS citas suyas.
 * - sin_enviar: factura la clínica y tiene citas con cobertura sin enviar a la ARS (o se le pierde el dinero, o las
 *   facturó el médico).
 */
export type ChoqueArs = 'doble' | 'sin_enviar';
export function choqueArs(factura: QuienFactura, enviadas: number, sinEnviar: number): ChoqueArs | null {
  if (factura === 'medico') return enviadas > 0 ? 'doble' : null;
  return sinEnviar > 0 ? 'sin_enviar' : null;
}

export interface FilaQuienFactura {
  medico_id: number; medico: string; ars_id: number; ars: string;
  citas: number; enviadas: number; sin_enviar: number; recientes: number;
  /** null: no hay fila (factura la clínica por defecto) */
  anotado: QuienFactura | null; codigo: string | null;
  sugerida: QuienFactura | null; choque: ChoqueArs | null;
}
export interface DatosQuienFactura { desde: string; hasta: string; filas: FilaQuienFactura[]; editar: boolean }

/** Arma cada fila del reporte con su sugerencia y su choque. */
export function filaQuienFactura(f: Omit<FilaQuienFactura, 'sugerida' | 'choque'>): FilaQuienFactura {
  return { ...f, sugerida: sugerirQuien(f.enviadas, f.sin_enviar), choque: choqueArs(f.anotado ?? 'clinica', f.enviadas, f.sin_enviar) };
}

/** Aviso en la campana (A4) para quien gestiona los honorarios. Su id cambia si cambian las citas: lo nuevo vuelve a avisar. */
/** hon-4b: `objecion` = el médico objetó líneas de su liquidación (`liquidacion`) desde «Mis honorarios»; `citas` = cuántas. */
export interface AvisoHonorario { id: string; tipo: ChoqueArs | 'objecion'; medico_id: number; medico: string; ars: string; citas: number; liquidacion?: string }
export function textoAvisoHonorario(a: AvisoHonorario): string {
  if (a.tipo === 'objecion') return `${a.medico} objetó ${a.citas === 1 ? 'una línea' : `${a.citas} líneas`} de su liquidación ${a.liquidacion ?? ''}: resuélvelas antes de aprobar.`;
  const n = `${a.citas} cita${a.citas === 1 ? '' : 's'}`;
  return a.tipo === 'doble'
    ? `${a.medico} le factura él mismo a ${a.ars}, pero la clínica también le envió ${n}: posible cobro doble.`
    : `${a.medico}: ${n} con ${a.ars} sin enviar a la ARS desde hace más de ${DIAS_SIN_ENVIAR} días.`;
}

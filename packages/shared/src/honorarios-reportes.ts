import { z } from 'zod';

/**
 * Reportes de honorarios (hon-4c, P10 aprobada por Carlos el 17-dic-2026), en Reportes › RR. HH. y en Nómina › Reportes.
 * Salen de las liquidaciones calculadas, aprobadas o pagadas de los meses elegidos (sin borradores ni anuladas).
 * - Por médico: bruto, retención, neto, pagado y saldo (lo que falta pagar).
 * - Por estudio: veces, cobrado, honorario y qué parte del cobrado es honorario.
 */
export const TIPOS_REP_HON = ['medicos', 'estudios'] as const;
export type TipoRepHon = (typeof TIPOS_REP_HON)[number];
export const NOMBRE_REP_HON: Record<TipoRepHon, string> = { medicos: 'Honorarios por médico', estudios: 'Honorarios por estudio' };

const MES = /^\d{4}-(?:0[1-9]|1[0-2])$/;
export const reporteHonSchema = z.object({
  tipo: z.enum(TIPOS_REP_HON).default('medicos'),
  desde: z.string().regex(MES, 'Elige el mes de inicio.'),
  hasta: z.string().regex(MES, 'Elige el mes final.'),
}).refine((x) => x.desde <= x.hasta, { message: 'El mes de inicio va antes del final.', path: ['desde'] })
  .refine((x) => (Number(x.hasta.slice(0, 4)) - Number(x.desde.slice(0, 4))) * 12 + Number(x.hasta.slice(5)) - Number(x.desde.slice(5)) < 24,
    { message: 'Elige hasta 24 meses a la vez.', path: ['desde'] });
export type FiltroRepHon = z.infer<typeof reporteHonSchema>;

export interface FilaRepHonMedico {
  medico_id: number; medico: string; liquidaciones: number; bruto: number; retencion: number; neto: number; pagado: number; saldo: number;
}
export interface FilaRepHonEstudio { servicio: string; veces: number; cobrado: number; honorario: number; pct: number | null }
export interface ReporteHonorarios {
  tipo: TipoRepHon; desde: string; hasta: string;
  medicos: FilaRepHonMedico[]; estudios: FilaRepHonEstudio[];
  total: { liquidaciones: number; bruto: number; retencion: number; neto: number; pagado: number; saldo: number; veces: number; cobrado: number; honorario: number; pct: number | null };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
/** Qué parte de lo cobrado es honorario, en %; sin cobrado no hay porcentaje. */
export const pctHonorario = (honorario: number, cobrado: number) => (cobrado > 0 ? r2((honorario / cobrado) * 100) : null);

/** Los totales del reporte (una sola cuenta para la pantalla, el Excel y las pruebas). */
export function totalesRepHon(medicos: FilaRepHonMedico[], estudios: FilaRepHonEstudio[]): ReporteHonorarios['total'] {
  const s = <T>(xs: T[], f: (x: T) => number) => r2(xs.reduce((t, x) => t + f(x), 0));
  const cobrado = s(estudios, (x) => x.cobrado), honorario = s(estudios, (x) => x.honorario);
  return {
    liquidaciones: medicos.reduce((t, x) => t + x.liquidaciones, 0), bruto: s(medicos, (x) => x.bruto), retencion: s(medicos, (x) => x.retencion),
    neto: s(medicos, (x) => x.neto), pagado: s(medicos, (x) => x.pagado), saldo: s(medicos, (x) => x.saldo),
    veces: estudios.reduce((t, x) => t + x.veces, 0), cobrado, honorario, pct: pctHonorario(honorario, cobrado),
  };
}

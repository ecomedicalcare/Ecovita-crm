import type { ReglaHonorario, TramoHonorario } from './honorarios.js';
import { calcularPartes, type EstudioCobrado, type FilaSimulada } from './honorarios-simular.js';

/**
 * Honorarios › Producción (hon-2b, A3 de docs/investigacion-honorarios-ars.md y bases de plan-nomina §8a): lo que se le
 * debe a cada médico en un período, sin guardar nada (la liquidación con retención y pago es hon-3).
 * - Lo que pagó el paciente cuenta el día que entró (sin ITBIS y con el descuento repartido).
 * - Lo de la ARS cuenta el día que la ARS pagó el lote, por lo cobrado menos la glosa; si le factura el médico a esa ARS,
 *   no se le liquida (se la paga la ARS a él).
 * - Las reglas y el acuerdo son los vigentes el día de cada cobro (H6).
 */
export interface AcuerdoVersion { medico_id: number; cobra: boolean; tramos: TramoHonorario[]; desde: string; hasta: string | null }
export interface MedicoProduccion { medico_id: number; nombre: string; especialidad_id: number | null; estudios: EstudioCobrado[] }
export interface DatosProduccion { desde: string; hasta: string; reglas: ReglaHonorario[]; acuerdos: AcuerdoVersion[]; medicos: MedicoProduccion[] }

export interface TotalesProduccion { paciente: number; ars: number; insumos: number; excluido: number; honorario: number; estudios: number }
export interface ProduccionMedico extends TotalesProduccion { medico_id: number; nombre: string; filas: FilaSimulada[] }

const r2 = (n: number) => Math.round(n * 100) / 100;
export const vigenteEn = (x: { desde: string; hasta: string | null }, f: string) => x.desde <= f && (x.hasta == null || x.hasta >= f);

export function produccionMedico(m: MedicoProduccion, d: Pick<DatosProduccion, 'reglas' | 'acuerdos'>): ProduccionMedico {
  const reglas = d.reglas.filter((r) => r.medico_id === null || r.medico_id === m.medico_id);
  const acuerdos = d.acuerdos.filter((a) => a.medico_id === m.medico_id);
  const acuerdo = (f: string) => acuerdos.find((a) => vigenteEn(a, f));
  const filas = calcularPartes(m.estudios, m, {
    reglas: (f) => reglas.filter((r) => vigenteEn(r, f)), cobra: (f) => acuerdo(f)?.cobra ?? true, tramos: (f) => acuerdo(f)?.tramos ?? [],
  });
  const suma = (f: (x: FilaSimulada) => number) => r2(filas.reduce((t, x) => t + f(x), 0));
  return {
    medico_id: m.medico_id, nombre: m.nombre, filas,
    paciente: suma((x) => (x.origen !== 'ars' ? x.base : 0)),
    ars: suma((x) => (x.origen === 'ars' && !x.excluida ? x.base : 0)),
    excluido: suma((x) => (x.excluida ? x.base : 0)),
    insumos: suma((x) => x.descontado),
    honorario: suma((x) => x.actual),
    estudios: new Set(filas.filter((x) => x.base > 0 && !x.excluida).map((x) => x.clave ?? x.id)).size,
  };
}

/** Todos los médicos con producción en el período, del que más se le debe al que menos, y el total. */
export function produccionHonorarios(d: DatosProduccion): { medicos: ProduccionMedico[]; total: TotalesProduccion } {
  const medicos = d.medicos.map((m) => produccionMedico(m, d)).sort((a, b) => b.honorario - a.honorario || a.nombre.localeCompare(b.nombre, 'es'));
  const t = (k: keyof TotalesProduccion) => r2(medicos.reduce((s, m) => s + m[k], 0));
  return { medicos, total: { paciente: t('paciente'), ars: t('ars'), insumos: t('insumos'), excluido: t('excluido'), honorario: t('honorario'), estudios: t('estudios') } };
}

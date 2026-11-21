import type { ClasifEval } from './evaluaciones.js';

/**
 * Reporte de salud · umbrales y pesos configurables (M2, reporte-salud-2). Los valores de fábrica son los del CRM y los
 * aprobados por Carlos (pesos 100/75/45/15, mínimo 5 personas en el modo «Para la empresa»). Se guardan en
 * `sistema.configuracion` (clave `rs_umbrales`) y los cambia quien puede configurar Evaluación médica.
 */
export interface UmbralesRs {
  /** «Referido» (requiere especialista): presión sistólica, diastólica e IMC desde estos valores. */
  pa_sis: number; pa_dia: number; imc: number;
  /** % de la población para generar cada recomendación automática. */
  enfermedad: number; tabaco: number; alcohol: number; drogas: number; sedentarismo: number;
  /** Pesos del índice de salud empresarial (0–100). */
  pesos: Record<ClasifEval, number>;
  /** Modo «Para la empresa»: grupos de menos personas se muestran como «< N» (evita reidentificar). */
  minimo: number;
}
export const UMBRALES_RS0: UmbralesRs = {
  pa_sis: 160, pa_dia: 100, imc: 35, enfermedad: 15, tabaco: 10, alcohol: 10, drogas: 5, sedentarismo: 20,
  pesos: { sano: 100, tratado: 75, referido: 45, enfermo_sin_tratamiento: 15 }, minimo: 5,
};
const num = (v: unknown, d: number, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 10) / 10)) : d; };

/** Lo que llega del formulario o de la base, dentro de rangos clínicos razonables. */
export function limpiarUmbralesRs(x: unknown): UmbralesRs {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, d = UMBRALES_RS0;
  const p = (o.pesos && typeof o.pesos === 'object' ? o.pesos : {}) as Record<string, unknown>;
  return {
    pa_sis: num(o.pa_sis, d.pa_sis, 120, 220), pa_dia: num(o.pa_dia, d.pa_dia, 70, 140), imc: num(o.imc, d.imc, 25, 60),
    enfermedad: num(o.enfermedad, d.enfermedad, 1, 100), tabaco: num(o.tabaco, d.tabaco, 1, 100), alcohol: num(o.alcohol, d.alcohol, 1, 100),
    drogas: num(o.drogas, d.drogas, 1, 100), sedentarismo: num(o.sedentarismo, d.sedentarismo, 1, 100),
    pesos: { sano: num(p.sano, 100, 0, 100), tratado: num(p.tratado, 75, 0, 100), referido: num(p.referido, 45, 0, 100), enfermo_sin_tratamiento: num(p.enfermo_sin_tratamiento, 15, 0, 100) },
    minimo: Math.trunc(num(o.minimo, d.minimo, 1, 20)),
  };
}

/** Modo del reporte: «interno» (todo, para el centro) o «empresa» (lo que se puede compartir con la empresa). */
export type ModoRs = 'interno' | 'empresa';
/** Un conteo para mostrar: en modo empresa, de 1 a minimo−1 se muestra «< minimo». */
export const cuentaRs = (n: number, modo: ModoRs, minimo: number): string => (modo === 'empresa' && n > 0 && n < minimo ? `< ${minimo}` : String(n));
/** ¿El paciente autorizó que la empresa lo vea identificado? (autorizó los estudios y no marcó «no autorizo»). */
export const identificable = (a: { estudios: boolean; aptitud: boolean; no: boolean }) => a.estudios && !a.no;

import { CLAVES_SIGNOS, SISTEMAS, imc, type ClaveSigno, type ConsultaHistoria, type DxHc, type MedConsulta } from '@ecovita/shared';

/** Estado del formulario de consulta (lo que el CRM leía de los campos con recoger()) y cómo se arma lo que se envía. */
export interface FormConsulta {
  fecha: string; medico_id: string; cita_id: string; tipo: string;
  motivo: string; ea: string; te: string; rs: string;
  sv: Record<ClaveSigno, string>; pesoU: 'kg' | 'lb';
  ex: string; sis: Record<string, string>;
  cie: string; dx: string; tipoDx: 'presuntivo' | 'definitivo'; otros: DxHc[];
  plan: string; meds: MedConsulta[]; ind: string; prox: string; priv: string; agendar: boolean;
  /** Control (fcu-4): mejora, estable o empeora. */ evol: string;
}
const vacioSv = () => Object.fromEntries(CLAVES_SIGNOS.map((k) => [k, ''])) as Record<ClaveSigno, string>;
export const formVacio = (o: Partial<FormConsulta> = {}): FormConsulta => ({
  fecha: '', medico_id: '', cita_id: '', tipo: 'consulta', motivo: '', ea: '', te: '', rs: '', sv: vacioSv(), pesoU: 'kg', ex: '',
  sis: Object.fromEntries(Object.keys(SISTEMAS).map((k) => [k, ''])), cie: '', dx: '', tipoDx: 'presuntivo', otros: [], plan: '', meds: [], ind: '', prox: '', priv: '',
  agendar: false, evol: '', ...o,
});

/** Una consulta guardada (borrador) → formulario. */
export function formDe(c: ConsultaHistoria, base: FormConsulta): FormConsulta {
  const sv = vacioSv();
  if (c.signos) for (const k of CLAVES_SIGNOS) sv[k] = c.signos[k] == null ? '' : String(c.signos[k]);
  return {
    ...base, fecha: c.fecha_consulta.replace(' ', 'T').slice(0, 16), medico_id: c.medico_id ? String(c.medico_id) : base.medico_id,
    cita_id: c.cita_id ? String(c.cita_id) : base.cita_id, tipo: c.tipo_consulta || 'consulta', motivo: c.motivo_consulta ?? '', ea: c.enfermedad_actual ?? '',
    te: c.tiempo_evolucion ?? '', rs: c.revision_sistemas ?? '', sv, pesoU: 'kg', ex: c.examen_fisico ?? '', sis: { ...base.sis, ...c.examen_sistemas },
    cie: c.diagnostico_cie10 ?? '', dx: c.diagnostico_nombre ?? '', tipoDx: c.tipo_diagnostico === 'definitivo' ? 'definitivo' : 'presuntivo',
    otros: c.diagnosticos_otros.map((x) => ({ cie10: x.cie10 ?? '', nombre: x.nombre })), plan: c.plan_tratamiento ?? '', meds: c.tratamientos_borrador.map((m) => ({ ...m })),
    ind: c.indicaciones ?? '', prox: c.proximo_control ?? '', priv: c.notas_privadas ?? '', evol: c.estado_evolucion ?? '',
  };
}

const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? null : Number(s));
/** Peso siempre en kg (el campo puede estar en libras). */
export const pesoKg = (f: FormConsulta) => {
  const v = num(f.sv.peso);
  return v == null ? null : f.pesoU === 'lb' ? Math.round(v * 0.45359237 * 10) / 10 : v;
};
export function leerSignos(f: FormConsulta): Record<ClaveSigno, number | null> {
  const o = Object.fromEntries(CLAVES_SIGNOS.map((k) => [k, num(f.sv[k])])) as Record<ClaveSigno, number | null>;
  o.peso = pesoKg(f);
  return o;
}
export const imcDe = (f: FormConsulta) => imc(pesoKg(f), num(f.sv.talla));
export const signosVacios = (f: FormConsulta) => CLAVES_SIGNOS.every((k) => f.sv[k].trim() === '');

/** Lo que se envía a consulta_guardar. */
export function cuerpo(f: FormConsulta, hcId: number, id: number | null, cerrar: boolean) {
  const sis = Object.fromEntries(Object.entries(f.sis).filter(([, v]) => v.trim()));
  return {
    hc_id: hcId, id: id ?? '', cerrar: cerrar ? 1 : 0, fecha_consulta: f.fecha, medico_id: f.medico_id, cita_id: f.cita_id, tipo_consulta: f.tipo,
    motivo_consulta: f.motivo.trim(), enfermedad_actual: f.ea.trim(), tiempo_evolucion: f.te.trim(), revision_sistemas: f.rs.trim(), signos: leerSignos(f),
    examen_fisico: f.ex.trim(), examen_sistemas: sis, diagnostico_cie10: f.cie.trim(), diagnostico_nombre: f.dx.trim(), tipo_diagnostico: f.tipoDx,
    diagnosticos_otros: f.otros, plan_tratamiento: f.plan.trim(), indicaciones: f.ind.trim(), proximo_control: f.prox, notas_privadas: f.priv.trim(), tratamientos: f.meds, estado_evolucion: f.tipo === 'control' ? f.evol : '',
  };
}
export type Poner = <K extends keyof FormConsulta>(k: K, v: FormConsulta[K] | ((a: FormConsulta[K]) => FormConsulta[K])) => void;

import { VACUNAS_EVAL, type AlergiaEval, type ValoresEval } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { noAplica } from '../../historia/util';

/**
 * fcu-2 · N2: la evaluación nueva llega llena con lo que la Historia clínica ya sabe del paciente (lo contrario de
 * `prellenar.ts`, que al firmar pasa la evaluación a la historia). Solo pasa lo que la historia afirma: un antecedente
 * marcado se marca. Uno sin marcar NO se da por negado (en la historia «sin marcar» no quiere decir «lo niega»), así que
 * el médico sigue preguntándolo. Lo confirma o lo cambia con el paciente antes de firmar.
 */
type Fila = Record<string, unknown>;
const V = 'deleted_at IS NULL';
const s = (v: unknown) => (v == null ? '' : String(v).trim());

/** [columna de la historia, campo de la evaluación] para los sí/no. */
const PERSONALES: [string, string][] = [['hipertension', 'ant_hipertension'], ['diabetes', 'ant_diabetes'], ['cardiopatia', 'ant_cardiaca'], ['enf_renal', 'ant_renal'],
  ['enf_hepatica', 'ant_hepatica'], ['fuma', 'epi_tabaquismo'], ['consume_alcohol', 'epi_alcoholismo'], ['consume_drogas', 'epi_drogas']];
const FAMILIARES: [string, string][] = [['hipertension', 'antfam_hipertension'], ['diabetes', 'antfam_diabetes'], ['cardiopatia', 'antfam_cardiaca'],
  ['cancer', 'antfam_cancer'], ['enf_mental', 'antfam_mental']];
/** Palabra que reconoce cada vacuna de la evaluación en el nombre que tiene en la historia (sin tildes ni mayúsculas). */
const VACUNA: Record<string, RegExp> = { vac_triple_viral: /triple|srp|sarampion/, vac_hepatitis_b: /hepatitis b/, vac_tetanos: /tetano|difteria|\btd\b|dt/,
  vac_covid19: /covid/, vac_fiebre_amarilla: /amarilla/ };
const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export interface DatosHistoria { personales: Fila | null; familiares: Fila | null; alergias: AlergiaEval[]; niegaAlergias: boolean; medicamentos: string[]; vacunas: string[]; sexo: string }
export interface DesdeHistoria { valores: ValoresEval; alergias: AlergiaEval[]; niegaAlergias: boolean; campos: number }

/** Lo que pasa de la historia al formulario (sin base: se prueba sola). */
export function evalDesdeHistoria(d: DatosHistoria): DesdeHistoria {
  const v: ValoresEval = {};
  for (const [fila, pares] of [[d.personales, PERSONALES], [d.familiares, FAMILIARES]] as const) for (const [col, campo] of pares) if (fila?.[col] === true) v[campo] = true;
  const p = d.personales;
  if (s(p?.hospitalizaciones)) { v.ant_hospitalizaciones = true; v.ant_hospitalizaciones_desc = s(p!.hospitalizaciones).slice(0, 255); }
  if (s(p?.otras_enfermedades)) v.ant_otros = s(p!.otras_enfermedades).slice(0, 500);
  if (s(d.familiares?.otras)) v.antfam_otros = s(d.familiares!.otras).slice(0, 500);
  if (d.sexo === 'F' && p) {
    const g: [string, string][] = [['num_embarazos', 'gineco_gestas'], ['num_partos', 'gineco_partos'], ['num_abortos', 'gineco_abortos']];
    for (const [col, campo] of g) if (p[col] != null && p[col] !== '') v[campo] = Number(p[col]);
    if (/^\d{4}-\d{2}-\d{2}/.test(s(p.fecha_ultima_regla))) v.gineco_fum = s(p.fecha_ultima_regla).slice(0, 10);
    if (s(p.metodo_anticonceptivo)) v.gineco_metodo_planificacion = s(p.metodo_anticonceptivo).slice(0, 255);
    if (g.some(([, c]) => v[c] != null) || v.gineco_fum) v.gineco_aplica = true;
  }
  if (d.medicamentos.length) v.medicamentos_actuales = d.medicamentos.join(', ').slice(0, 1000);
  for (const [campo] of VACUNAS_EVAL) if (d.vacunas.some((n) => VACUNA[campo]?.test(plano(n)))) v[campo] = true;
  const campos = Object.keys(v).filter((k) => k !== 'gineco_aplica').length + d.alergias.length;
  return { valores: v, alergias: d.alergias, niegaAlergias: !d.alergias.length && d.niegaAlergias, campos };
}

/** La historia del paciente, si tiene, con lo que la evaluación puede traer. */
export async function leerHistoria(pid: number, sexo: string): Promise<(DesdeHistoria & { hc_id: number; numero: string }) | null> {
  const hc = await uno<{ id: number; numero_expediente: string; secciones_no_aplica: unknown }>(
    `SELECT id::int, numero_expediente, secciones_no_aplica FROM clinico.historias_clinicas WHERE paciente_id = :pid AND ${V} ORDER BY id LIMIT 1`, { pid });
  if (!hc) return null;
  const h = { h: hc.id };
  const [personales, familiares, alergias, meds, vacunas] = await Promise.all([
    uno<Fila>(`SELECT * FROM clinico.hc_antecedentes_personales WHERE historia_clinica_id = :h AND ${V} ORDER BY id LIMIT 1`, h),
    uno<Fila>(`SELECT * FROM clinico.hc_antecedentes_familiares WHERE historia_clinica_id = :h AND ${V} ORDER BY id LIMIT 1`, h),
    sel<Fila>(`SELECT tipo, agente, reaccion, severidad FROM clinico.hc_alergias WHERE historia_clinica_id = :h AND ${V} AND coalesce(agente, '') <> '' ORDER BY id`, h),
    sel<{ m: string }>(`SELECT medicamento AS m FROM clinico.hc_tratamientos WHERE historia_clinica_id = :h AND ${V} AND coalesce(activo, true) AND coalesce(medicamento, '') <> '' ORDER BY id LIMIT 15`, h),
    sel<{ n: string }>(`SELECT nombre_vacuna AS n FROM clinico.hc_vacunas WHERE historia_clinica_id = :h AND ${V} AND coalesce(nombre_vacuna, '') <> ''`, h),
  ]);
  const r = evalDesdeHistoria({
    personales: personales ?? null, familiares: familiares ?? null, sexo,
    alergias: alergias.map((a) => ({ tipo: s(a.tipo), agente: s(a.agente), reaccion: s(a.reaccion), severidad: s(a.severidad) })),
    niegaAlergias: noAplica(hc.secciones_no_aplica).includes('alergias'), medicamentos: meds.map((x) => s(x.m)), vacunas: vacunas.map((x) => s(x.n)),
  });
  return { ...r, hc_id: hc.id, numero: hc.numero_expediente };
}

/** Signo de la consulta → campo de la evaluación (fcu-3b). Mismas unidades: kg y cm. */
const SV_DE_CONSULTA: [string, string][] = [['presion_sistolica', 'sv_presion_sistolica'], ['presion_diastolica', 'sv_presion_diastolica'], ['frecuencia_cardiaca', 'sv_fc'],
  ['frecuencia_resp', 'sv_fr'], ['temperatura', 'sv_temperatura'], ['saturacion_o2', 'sv_spo2'], ['peso', 'sv_peso'], ['talla', 'sv_talla'], ['imc', 'sv_imc']];

/** Los signos que se tomaron en la consulta de donde salió la evaluación (la abierta desde el Consultorio). */
export async function signosDeConsulta(consultaId: number): Promise<Record<string, number>> {
  const sv = await uno<Fila>(`SELECT * FROM clinico.hc_signos_vitales WHERE consulta_id = :c AND ${V} ORDER BY id DESC LIMIT 1`, { c: consultaId });
  const v: Record<string, number> = {};
  for (const [de, a] of SV_DE_CONSULTA) if (sv?.[de] != null && Number.isFinite(Number(sv[de])) && Number(sv[de]) > 0) v[a] = Number(sv[de]);
  return v;
}

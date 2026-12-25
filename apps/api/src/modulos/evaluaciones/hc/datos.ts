import { APTITUD_EVAL, MOTIVOS_EVAL, limpiarExtraEval, type MotivoEval, textoCirugias, textoRestriccion, type ExtraEval } from '@ecovita/shared';

/**
 * Lo que la evaluación firmada aporta a la historia clínica (evaluacion-4), ya traducido a las columnas de `clinico.hc_*`.
 * Aquí no se toca la base: `prellenar.ts` decide qué se escribe (solo donde la historia no tiene dato).
 * Un sí/no solo se pasa si la evaluación lo dice claro: «Sí» → true; «Niega» (está en *_negados) → false; sin marcar → nada.
 */
type Fila = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v).trim());
const n = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const si = (v: unknown) => v === true || v === 1 || v === '1';
const lista = (v: unknown) => new Set(s(v).split(',').map((x) => x.trim()).filter(Boolean));
const SIN_MED = /^(ninguno|ninguna|ningun[oa]?|no|niega|negado|n\/?a)\.?$/i;

/** Sí/no de un antecedente: true si se marcó, false si se negó, null si no se dijo nada. */
function sn(e: Fila, col: string, negados: Set<string>): boolean | null {
  if (si(e[col])) return true;
  return negados.has(col) ? false : null;
}
const lineas = (pares: [string, unknown][]) => pares.map(([t, v]) => (s(v) ? `${t}: ${s(v)}` : '')).filter(Boolean).join('\n');

export function personales(e: Fila, ex: ExtraEval): Fila {
  const neg = lista(e.ant_negados), epi = lista(e.epi_negados);
  const v: Fila = {
    hipertension: sn(e, 'ant_hipertension', neg), diabetes: sn(e, 'ant_diabetes', neg), cardiopatia: sn(e, 'ant_cardiaca', neg),
    enf_renal: sn(e, 'ant_renal', neg), enf_hepatica: sn(e, 'ant_hepatica', neg),
    fuma: sn(e, 'epi_tabaquismo', epi), consume_alcohol: sn(e, 'epi_alcoholismo', epi), consume_drogas: sn(e, 'epi_drogas', epi),
    otras_enfermedades: lineas([['Hipertensión', e.ant_hipertension_desc], ['Diabetes', e.ant_diabetes_desc], ['Cardíaca', e.ant_cardiaca_desc],
      ['Respiratoria', si(e.ant_respiratoria) ? s(e.ant_respiratoria_desc) || 'Sí' : ''], ['Renal', e.ant_renal_desc], ['Hepática', e.ant_hepatica_desc],
      ['Infecciosas', si(e.ant_infecciosas) ? s(e.ant_infecciosas_desc) || 'Sí' : ''], ['Otros', e.ant_otros]]) || null,
    cirugias_previas: (ex.quirurgicos.lista.length ? textoCirugias(ex.quirurgicos.lista) : s(e.ant_cirugias_desc)) || (ex.quirurgicos.ninguno ? 'Niega cirugías.' : null),
    hospitalizaciones: s(e.ant_hospitalizaciones_desc) || null,
    habitos_detalle: lineas([['Tabaco', e.epi_tabaquismo_desc], ['Alcohol', e.epi_alcoholismo_desc], ['Otras sustancias', e.epi_drogas_desc], ['Actividad física', e.epi_actividad_fisica]]) || null,
  };
  if (si(e.gineco_aplica)) Object.assign(v, {
    num_embarazos: n(e.gineco_gestas), num_partos: n(e.gineco_partos), num_abortos: n(e.gineco_abortos),
    fecha_ultima_regla: /^\d{4}-\d{2}-\d{2}/.test(s(e.gineco_fum)) ? s(e.gineco_fum).slice(0, 10) : null, metodo_anticonceptivo: s(e.gineco_metodo_planificacion) || null,
  });
  return v;
}

export function familiares(e: Fila): Fila {
  const neg = lista(e.antfam_negados);
  return {
    hipertension: sn(e, 'antfam_hipertension', neg), diabetes: sn(e, 'antfam_diabetes', neg), cardiopatia: sn(e, 'antfam_cardiaca', neg),
    cancer: sn(e, 'antfam_cancer', neg), enf_mental: sn(e, 'antfam_mental', neg),
    otras: lineas([['Hipertensión', e.antfam_hipertension_desc], ['Diabetes', e.antfam_diabetes_desc], ['Cardíaca', e.antfam_cardiaca_desc], ['Cáncer', e.antfam_cancer_desc],
      ['Renal', si(e.antfam_renal) ? s(e.antfam_renal_desc) || 'Sí' : ''], ['Mental', e.antfam_mental_desc], ['Otros', e.antfam_otros]]) || null,
  };
}

/** Vacunas que la evaluación da por aplicadas (sin fecha: la evaluación no la pide). [nombre, palabra para no repetirla]. */
export function vacunas(e: Fila): [string, string][] {
  const out: [string, string][] = [];
  for (const [col, nom, clave] of [['vac_triple_viral', 'Triple viral (SRP)', 'triple'], ['vac_hepatitis_b', 'Hepatitis B', 'hepatitis b'], ['vac_tetanos', 'Tétanos (Td)', 'tetano'],
    ['vac_covid19', 'COVID-19', 'covid'], ['vac_fiebre_amarilla', 'Fiebre amarilla', 'amarilla']] as const) if (si(e[col])) out.push([nom, clave]);
  for (const x of s(e.vac_otras).split(/[,;\n]+/).map((t) => t.trim()).filter((t) => t.length > 2 && !SIN_MED.test(t))) out.push([x.slice(0, 120), x.toLowerCase().slice(0, 40)]);
  return out;
}

export const medicamentos = (e: Fila) => (SIN_MED.test(s(e.medicamentos_actuales)) ? [] : s(e.medicamentos_actuales).split(/[,;\n]+/).map((t) => t.trim()).filter((t) => t.length > 1).slice(0, 15).map((t) => t.slice(0, 160)));

const EF: [string, string][] = [['ef_estado_general', 'Estado general'], ['ef_cabeza_cuello', 'Cabeza y cuello'], ['ef_respiratorio', 'Respiratorio'], ['ef_cardiovascular', 'Cardiovascular'],
  ['ef_abdomen', 'Abdomen'], ['ef_musculoesqueletico', 'Musculoesquelético'], ['ef_neurologico', 'Neurológico'], ['ef_otros', 'Otros']];

/** La consulta «Chequeo preventivo» que resume la evaluación en el expediente, con sus signos vitales. */
export function consulta(e: Fila, ex: ExtraEval, m: MotivoEval) {
  const motivo = m.cat.map((c) => MOTIVOS_EVAL.find((x) => x[0] === c)?.[1] ?? '').filter(Boolean).join(', ');
  const apt = APTITUD_EVAL.find((a) => a[0] === s(e.aptitud));
  const dx = ex.diagnosticos.map((d) => ({ cie10: d.codigo || null, nombre: d.nombre })).filter((d) => d.nombre);
  return {
    motivo_consulta: `Evaluación médica ${s(e.codigo)}${motivo ? ` · ${motivo}` : ''}`.slice(0, 500),
    examen_fisico: lineas(EF.map(([c, t]) => [t, e[c]])) || null,
    diagnostico_cie10: dx[0]?.cie10 ?? null, diagnostico_nombre: dx[0]?.nombre ?? (s(e.impresion_clinica) || null),
    diagnosticos_otros: dx.length > 1 ? JSON.stringify(dx.slice(1)) : null, tipo_diagnostico: 'definitivo',
    plan_tratamiento: [...ex.post.recomendaciones, ...ex.post.estudios.map((x) => `Estudio: ${x}`)].join('\n') || null,
    indicaciones: [apt ? `Aptitud: ${apt[1]}` : '', s(e.aptitud_restricciones) ? `Restricciones: ${s(e.aptitud_restricciones)}` : '',
      ...ex.aptitud_det.restricciones.map((x) => `Restricción: ${textoRestriccion(x)}`), ...ex.aptitud_det.recomendaciones.map((x) => `Recomendación: ${x}`)].filter(Boolean).join('\n') || null,
    signos: { presion_sistolica: n(e.sv_presion_sistolica), presion_diastolica: n(e.sv_presion_diastolica), frecuencia_cardiaca: n(e.sv_fc), frecuencia_resp: n(e.sv_fr),
      temperatura: n(e.sv_temperatura), saturacion_o2: n(e.sv_spo2), peso: n(e.sv_peso), talla: n(e.sv_talla), imc: n(e.sv_imc) } as Record<string, number | null>,
  };
}

export const extraDe = (e: Fila) => limpiarExtraEval(Object.fromEntries(['quirurgicos', 'alergias', 'diagnosticos', 'post', 'aptitud_det'].map((k) => [k, e[k]])));

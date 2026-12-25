import { pta, ANT_EN_LISTA, ANT_EPI, ANT_FAMILIARES, ANT_HABITOS, ANT_PERSONALES, EXAMEN_EVAL, VACUNAS_EVAL, estudiosGrupos, type ExtraEval, type MotivoEval, type ValoresEval } from '@ecovita/shared';

/**
 * Avance por sección (REGLAS de evaluacion-medica-form.js): [hechos, total] o null (no aplica: datos del paciente y
 * estudios sin solicitar). El total del formulario suma todas.
 */
export type Avance = Record<string, [number, number] | null>;
/** Personales que se marcan en la pantalla (cirugías y alergias van como lista en «Quirúrgicos y alergias»). */
export const ANT_PERSONALES_VISTA = ANT_PERSONALES.filter(([c]) => !(ANT_EN_LISTA as readonly string[]).includes(c));
const ESTUDIOS = estudiosGrupos().flatMap(([, , l]) => l.map(([c]) => c));

export function avance(v: ValoresEval, x: ExtraEval, m: MotivoEval, laboral: boolean, medico: number | null, dias: number, sexo = ''): { sec: Avance; pct: number } {
  const t = (k: string) => String(v[k] ?? '').trim();
  const si = (k: string) => v[k] === true || v[k] === 1;
  const neg = (k: string) => Object.values({ a: v.ant_negados, b: v.antfam_negados, c: v.epi_negados }).some((l) => String(l ?? '').split(',').includes(k));
  const ants = (l: readonly (readonly [string, string, string])[]): [number, number] => [l.filter(([c]) => si(c) || neg(c)).length, l.length];
  const hab = ants(ANT_HABITOS);
  const solicitados = ESTUDIOS.filter(si);
  const sec: Avance = {
    datos: null,
    motivo: m.cat.length ? [m.cat.filter((c) => m.op.some((o) => o.startsWith(c.slice(0, 3))) || (m.txt[c] ?? '').trim()).length, m.cat.length] : [0, 1],
    personales: ants(ANT_PERSONALES_VISTA),
    quirurgicos: [(x.quirurgicos.ninguno || x.quirurgicos.lista.some((c) => c.procedimiento.trim()) ? 1 : 0) + (x.alergias.ninguna || x.alergias.lista.some((a) => a.agente.trim()) ? 1 : 0), 2],
    laborales: [(x.laborales.primer_empleo || x.laborales.puestos.length ? 1 : 0) + (x.laborales.accidentes ? 1 : 0), 2],
    vision: [(x.vision.od_sc && x.vision.oi_sc ? 1 : 0) + (x.vision.colores ? 1 : 0) + (x.vision.lentes === 'si' ? (x.vision.od_cc && x.vision.oi_cc ? 1 : 0) : 0),
      x.vision.lentes === 'si' ? 3 : 2],
    // «No aplica» no suma como completa; sin elegir todavía queda pendiente (salvo en hombres)
    gineco: si('gineco_aplica') ? [t('gineco_fum') || t('gineco_menarquia_edad') ? 1 : 0, 1] : sexo === 'M' || v.gineco_aplica != null ? null : [0, 1],
    familiares: ants(ANT_FAMILIARES),
    medicamentos: [t('medicamentos_actuales') ? 1 : 0, 1],
    habitos: [hab[0] + (t('epi_actividad_fisica') ? 1 : 0), hab[1] + 1],
    epi: ants(ANT_EPI),
    vacunas: [VACUNAS_EVAL.filter(([c]) => si(c) || String(v.vac_negados ?? '').split(',').includes(c) || String(v.vac_pendientes ?? '').split(',').includes(c)).length, VACUNAS_EVAL.length],
    signos: [['sv_presion_sistolica', 'sv_presion_diastolica', 'sv_fc', 'sv_fr', 'sv_temperatura', 'sv_spo2'].filter(t).length, 6],
    antropo: [['sv_peso', 'sv_talla'].filter(t).length, 2],
    examen: [EXAMEN_EVAL.filter(([c]) => t(c)).length, EXAMEN_EVAL.length],
    audio: x.pruebas.audio.hecha ? [(pta(x.pruebas.audio.od) != null ? 1 : 0) + (pta(x.pruebas.audio.oi) != null ? 1 : 0), 2] : null,
    espiro: x.pruebas.espiro.hecha ? [(['fvc', 'fev1', 'ratio'] as const).filter((k) => x.pruebas.espiro[k] != null).length, 3] : null,
    estudios: solicitados.length ? [solicitados.filter((c) => t(`${c}_resultado`)).length, solicitados.length]
      : Object.values(x.pruebas.lab.valores).some((n) => n != null) || x.pruebas.rx.hecha ? [x.pruebas.rx.hecha && !x.pruebas.rx.resultado ? 0 : 1, 1] : null,
    // diagnóstico: al menos un CIE-10 (o ninguno sugerido y confirmado) y la post-evaluación revisada
    diagnostico: [(x.diagnosticos.length ? 1 : 0) + (x.post.recomendaciones.length || x.post.alertas.length || x.post.estudios.length ? 1 : 0), 2],
    obs: [(t('observaciones_medicas') ? 1 : 0) + (t('firma_paciente_img') ? 1 : 0) + (laboral && (si('aut_estudios') || si('aut_aptitud') || si('aut_no_autoriza')) ? 1 : 0), laboral ? 3 : 2],
    cierre: [(dias > 0 ? 1 : 0) + (medico ? 1 : 0), 2],
  };
  let h = 0, tot = 0;
  for (const r of Object.values(sec)) if (r) { h += Math.min(r[0], r[1]); tot += r[1]; }
  return { sec, pct: tot ? Math.round((h / tot) * 100) : 0 };
}
/** Estado de una sección para el índice y su encabezado: completa, a medias, vacía o no aplica. */
export type EstadoSec = 'ok' | 'medio' | 'vacio' | 'na';
export function estadoSec(r: [number, number] | null | undefined, id: string, ro = false): [EstadoSec, string] {
  if (!r) return ['na', id === 'datos' ? 'De la ficha del paciente' : id === 'gineco' ? 'No aplica' : id === 'audio' || id === 'espiro' ? 'No se realizó' : 'Sin estudios solicitados'];
  if (r[0] >= r[1]) return ['ok', 'Completa'];
  if (r[0] > 0) return ['medio', `${r[0]} de ${r[1]}`];
  return ['vacio', ro ? 'Sin datos' : 'Pendiente'];
}

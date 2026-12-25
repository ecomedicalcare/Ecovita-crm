/**
 * Evaluación médica · datos ampliados (evaluacion-2a bis, pedido de Carlos del 18-nov-2026): antecedentes quirúrgicos,
 * alergias, antecedentes laborales, agudeza visual, y hallazgos y referidos por sección. Van en columnas jsonb de
 * clinico.evaluaciones (sql/pg/022); las alergias usan los tipos y severidades de Historia clínica para prellenarla luego; `limpiarExtraEval` es la única puerta de entrada (la usa la API al guardar y leer).
 */
export type SeveridadEval = 'leve' | 'moderada' | 'severa';
export interface CirugiaEval { procedimiento: string; anio: string; obs: string }
export interface AlergiaEval { tipo: string; agente: string; reaccion: string; severidad: string }
export interface PuestoEval { puesto: string; empresa: string; anios: string; riesgos: string[] }
export interface LaboralesEval { puestos: PuestoEval[]; primer_empleo: boolean; accidentes: 'si' | 'no' | ''; accidentes_desc: string }
export interface VisionEval { od_sc: string; oi_sc: string; od_cc: string; oi_cc: string; lentes: 'si' | 'no' | ''; colores: string; obs: string }
export interface HallazgoEval { seccion: string; texto: string; severidad: SeveridadEval; origen: 'medico' | 'auto' }
export interface ReferidoEval { seccion: string; especialidad: string; motivo: string }
export interface ExtraEval {
  quirurgicos: { ninguno: boolean; lista: CirugiaEval[] }; alergias: { ninguna: boolean; lista: AlergiaEval[] };
  laborales: LaboralesEval; vision: VisionEval; hallazgos: HallazgoEval[]; referidos: ReferidoEval[]; talla_unidad: 'cm' | 'ft';
  pruebas: PruebasEval;
  /** evaluacion-2c: diagnósticos CIE-10, post-evaluación y decisiones del médico sobre lo sugerido (evaluacion-diag.ts). */
  diagnosticos: DiagnosticoEval[]; post: PostEval; decisiones: DecisionesEval;
  /** evaluacion-2c parte 2: la decisión de aptitud en 2 pasos (evaluacion-aptitud.ts). */
  aptitud_det: AptitudDet;
}

export const SEVERIDADES_EVAL: readonly [SeveridadEval, string, 'info' | 'warn' | 'danger'][] = [
  ['leve', 'Leve', 'info'], ['moderada', 'Moderada', 'warn'], ['severa', 'Severa', 'danger'],
];
/** Exposiciones a riesgo de los puestos anteriores: [clave, texto, ícono]. */
export const RIESGOS_LAB: readonly [string, string, string][] = [
  ['ruido', 'Ruido', 'volume-2'], ['polvo', 'Polvo', 'cloud'], ['quimicos', 'Químicos', 'flask-conical'], ['vibracion', 'Vibración', 'audio-waveform'],
  ['ergonomico', 'Ergonómico / cargas', 'package'], ['altura', 'Trabajo en altura', 'arrow-up-from-line'], ['biologico', 'Biológico', 'bug'],
  ['radiacion', 'Radiación', 'radiation'], ['temperatura', 'Calor o frío', 'thermometer'], ['electrico', 'Eléctrico', 'zap'],
  ['maquinaria', 'Maquinaria', 'settings-2'], ['psicosocial', 'Psicosocial', 'brain'],
];
/** Escala de Snellen (más las de baja visión) para la agudeza visual. */
export const SNELLEN: readonly string[] = ['20/15', '20/20', '20/25', '20/30', '20/40', '20/50', '20/70', '20/100', '20/200', '20/400',
  'Cuenta dedos', 'Movimiento de manos', 'Percibe luz', 'No percibe luz'];
export const VISION_COLORES: readonly [string, string, 'ok' | 'warn' | 'info'][] = [
  ['normal', 'Normal (Ishihara)', 'ok'], ['alterada', 'Alterada', 'warn'], ['no_evaluada', 'No evaluada', 'info'],
];
/** Especialidades sugeridas para «Referir a especialista» (se puede escribir otra). */
export const ESPECIALIDADES_REF: readonly string[] = ['Cardiología', 'Oftalmología', 'Otorrinolaringología', 'Neumología', 'Endocrinología',
  'Medicina interna', 'Ortopedia y traumatología', 'Neurología', 'Psiquiatría', 'Psicología', 'Dermatología', 'Gastroenterología', 'Nefrología',
  'Ginecología', 'Urología', 'Odontología', 'Nutrición', 'Fisiatría'];
/** Secciones que aceptan hallazgos y referidos (las demás no los muestran). */
export const SECCIONES_HALLAZGO = ['personales', 'quirurgicos', 'familiares', 'habitos', 'laborales', 'signos', 'antropo', 'examen', 'vision', 'audio', 'espiro', 'estudios'] as const;

export const extraVacio = (): ExtraEval => ({
  quirurgicos: { ninguno: false, lista: [] }, alergias: { ninguna: false, lista: [] },
  laborales: { puestos: [], primer_empleo: false, accidentes: '', accidentes_desc: '' },
  vision: { od_sc: '', oi_sc: '', od_cc: '', oi_cc: '', lentes: '', colores: '', obs: '' }, hallazgos: [], referidos: [], talla_unidad: 'cm', pruebas: pruebasVacias(),
  diagnosticos: [], post: postVacio(), decisiones: {}, aptitud_det: aptitudDetVacia(),
});

import { quitarEtiquetas } from './evaluacion-texto.js';
import { SEVERIDADES, TIPOS_ALERGIA } from './historia.js';
import { limpiarPruebasEval, pruebasVacias, type PruebasEval } from './evaluacion-pruebas.js';
import { aptitudDetVacia, limpiarAptitudDet, type AptitudDet } from './evaluacion-aptitud.js';
import { limpiarDiagEval, postVacio, type DecisionesEval, type DiagnosticoEval, type PostEval } from './evaluacion-diag.js';

type O = Record<string, unknown>;
const obj = (x: unknown): O => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : {});
const arr = (x: unknown): O[] => (Array.isArray(x) ? x.map(obj) : []);
const t = (x: unknown, max = 200) => quitarEtiquetas(typeof x === 'string' || typeof x === 'number' ? String(x) : '').trim().slice(0, max);
const de = <T extends string>(x: unknown, ok: readonly T[], def: T): T => (ok.includes(x as T) ? (x as T) : def);
const SEV = SEVERIDADES_EVAL.map(([k]) => k);
const SECS: readonly string[] = SECCIONES_HALLAZGO;

/** Deja solo lo conocido, con largo y cantidad máximos (lo que viene del navegador o de la base). */
export function limpiarExtraEval(x: unknown): ExtraEval {
  const e = obj(x), q = obj(e.quirurgicos), a = obj(e.alergias), l = obj(e.laborales), v = obj(e.vision);
  const cir = arr(q.lista).map((c) => ({ procedimiento: t(c.procedimiento, 160), anio: t(c.anio, 4).replace(/\D/g, ''), obs: t(c.obs, 300) })).filter((c) => c.procedimiento).slice(0, 30);
  const ale = arr(a.lista).map((c) => ({ tipo: de(c.tipo, Object.keys(TIPOS_ALERGIA), 'otra'), agente: t(c.agente, 160), reaccion: t(c.reaccion, 300),
    severidad: de(c.severidad, ['', ...Object.keys(SEVERIDADES)], '') })).filter((c) => c.agente).slice(0, 30);
  const riesgos = RIESGOS_LAB.map(([k]) => k);
  const puestos = arr(l.puestos).map((p) => ({ puesto: t(p.puesto, 160), empresa: t(p.empresa, 160), anios: t(p.anios, 10),
    riesgos: (Array.isArray(p.riesgos) ? p.riesgos : []).filter((r): r is string => riesgos.includes(r as string)) })).filter((p) => p.puesto || p.empresa).slice(0, 20);
  const snel = (y: unknown) => (SNELLEN.includes(t(y, 30)) ? t(y, 30) : '');
  const acc = de<'si' | 'no' | ''>(l.accidentes, ['si', 'no', ''], '');
  return {
    quirurgicos: { ninguno: q.ninguno === true && !cir.length, lista: cir }, alergias: { ninguna: a.ninguna === true && !ale.length, lista: ale },
    laborales: { puestos, primer_empleo: l.primer_empleo === true && !puestos.length, accidentes: acc, accidentes_desc: acc === 'si' ? t(l.accidentes_desc, 500) : '' },
    vision: { od_sc: snel(v.od_sc), oi_sc: snel(v.oi_sc), od_cc: snel(v.od_cc), oi_cc: snel(v.oi_cc), lentes: de<'si' | 'no' | ''>(v.lentes, ['si', 'no', ''], ''),
      colores: de(v.colores, ['', ...VISION_COLORES.map(([k]) => k)], ''), obs: t(v.obs, 500) },
    hallazgos: arr(e.hallazgos).map((h) => ({ seccion: de(h.seccion, SECS, 'examen'), texto: t(h.texto, 300), severidad: de(h.severidad, SEV, 'leve'),
      origen: de<'medico' | 'auto'>(h.origen, ['medico', 'auto'], 'medico') })).filter((h) => h.texto).slice(0, 60),
    referidos: arr(e.referidos).map((r) => ({ seccion: de(r.seccion, SECS, 'examen'), especialidad: t(r.especialidad, 80), motivo: t(r.motivo, 300) }))
      .filter((r) => r.especialidad).slice(0, 30),
    talla_unidad: e.talla_unidad === 'ft' ? 'ft' : 'cm', pruebas: limpiarPruebasEval(e.pruebas), ...limpiarDiagEval(e), aptitud_det: limpiarAptitudDet(e.aptitud_det),
  };
}
/** Antecedentes personales que ahora se llevan como lista (sección Quirúrgicos y alergias); el guardado los sigue llenando. */
export const ANT_EN_LISTA = ['ant_cirugias', 'ant_alergias_med'] as const;
export const textoCirugias = (l: CirugiaEval[]) => l.map((c) => `${c.procedimiento}${c.anio ? ` (${c.anio})` : ''}`).join('; ').slice(0, 255);
export const textoAlergias = (l: AlergiaEval[]) => l.map((c) => `${c.agente}${c.reaccion ? `: ${c.reaccion}` : ''}`).join('; ').slice(0, 255);
/** Columnas jsonb de clinico.evaluaciones ↔ partes de ExtraEval. */
export const COLS_EXTRA_EVAL = ['quirurgicos', 'alergias', 'laborales', 'vision', 'hallazgos', 'referidos', 'pruebas', 'diagnosticos', 'post', 'decisiones', 'aptitud_det'] as const;

/**
 * Evaluación médica · motor de hallazgos automáticos (evaluacion-2c, captura «Lectura de estudios y hallazgos»): cada
 * sección convierte sus datos en hallazgos con severidad, y cada hallazgo trae su CIE-10 sugerido, la recomendación, el
 * estudio complementario y el especialista al que conviene referir. Lo usan la pantalla (sugerencias que el médico
 * confirma o descarta), la post-evaluación y la aptitud sugerida. Orientativo: siempre decide el médico.
 * Los umbrales están en UMBRALES_EVAL (evaluacion-2c parte 2 los hace editables en Configuraciones).
 */
import { SNELLEN, type ExtraEval, type SeveridadEval } from './evaluacion-extra.js';
import { CIE10_EVAL, type DecisionEval, type DecisionesEval } from './evaluacion-diag.js';
import { leerAudio, leerEspiro, leerLab } from './evaluacion-pruebas.js';

export interface HallazgoAuto {
  clave: string; seccion: string; texto: string; severidad: SeveridadEval;
  cie10?: string; recomendacion?: string; estudio?: string; referir?: string; alerta?: boolean;
}
type Valores = Record<string, string | number | boolean | null | undefined>;

export interface UmbralesEval {
  pa_crisis: [number, number]; pa_e2: [number, number]; pa_e1: [number, number]; pa_elevada: [number, number]; pa_baja: [number, number];
  imc_bajo: number; imc_sobrepeso: number; imc_obesidad: number; imc_obesidad2: number; imc_obesidad3: number;
  fc_alta: number; fc_baja: number; temp_fiebre: number; spo2_baja: number; spo2_critica: number; vision_limite: string;
}
export const UMBRALES_EVAL: UmbralesEval = {
  pa_crisis: [180, 120], pa_e2: [160, 100], pa_e1: [140, 90], pa_elevada: [130, 80], pa_baja: [90, 60],
  imc_bajo: 18.5, imc_sobrepeso: 25, imc_obesidad: 30, imc_obesidad2: 35, imc_obesidad3: 40,
  fc_alta: 100, fc_baja: 60, temp_fiebre: 38, spo2_baja: 95, spo2_critica: 90, vision_limite: '20/40',
};
/** Rango de la diastólica en los umbrales de presión. */
export const DIAST = [30, 200] as const;
/** Los umbrales editables (Configuraciones › Evaluación médica): [clave, texto, unidad, mín, máx]. Las de presión son sistólica/diastólica. */
export const CAMPOS_UMBRAL: readonly [keyof UmbralesEval, string, string, number, number][] = [
  ['pa_elevada', 'Hipertensión grado 1 desde', 'mmHg', 60, 250], ['pa_e1', 'Hipertensión grado 2 desde', 'mmHg', 60, 250], ['pa_e2', 'Grado 2 severo desde', 'mmHg', 60, 260],
  ['pa_crisis', 'Crisis hipertensiva desde', 'mmHg', 60, 300], ['pa_baja', 'Hipotensión por debajo de', 'mmHg', 40, 140],
  ['imc_bajo', 'Bajo peso: IMC menor de', 'kg/m²', 10, 25], ['imc_sobrepeso', 'Sobrepeso desde', 'kg/m²', 20, 35], ['imc_obesidad', 'Obesidad I desde', 'kg/m²', 25, 40],
  ['imc_obesidad2', 'Obesidad II desde', 'kg/m²', 30, 45], ['imc_obesidad3', 'Obesidad III desde', 'kg/m²', 35, 60],
  ['fc_alta', 'Taquicardia: FC mayor de', 'lpm', 80, 160], ['fc_baja', 'Bradicardia: FC menor de', 'lpm', 30, 70], ['temp_fiebre', 'Fiebre desde', '°C', 37, 40],
  ['spo2_baja', 'SatO₂ baja por debajo de', '%', 85, 99], ['spo2_critica', 'SatO₂ crítica por debajo de', '%', 70, 95], ['vision_limite', 'Agudeza visual alterada desde', 'Snellen', 0, 0],
];
/** Primer umbral vacío o fuera de su rango: se rechaza en vez de volver al de fábrica diciendo «guardado». */
export function umbralMalo(x: unknown): { clave: string; mensaje: string } | null {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  for (const [k, t, u, mn, mx] of CAMPOS_UMBRAL) {
    if (k === 'vision_limite') continue;
    const par = Array.isArray(UMBRALES_EVAL[k]), v = par ? (Array.isArray(o[k]) ? (o[k] as unknown[]) : [null, null]) : [o[k]];
    for (const [i, y] of v.entries()) {
      const a = i ? DIAST[0] : mn, b = i ? DIAST[1] : mx, n = y === '' || y == null ? NaN : Number(y);
      if (!(n >= a && n <= b)) return { clave: par ? `${k}.${i}` : k, mensaje: `${t}${par ? (i ? ', diastólica' : ', sistólica') : ''}: debe estar entre ${a} y ${b} ${u}.` };
    }
  }
  return null;
}
/** Mezcla lo guardado con los valores de fábrica, dentro de su rango. */
export function limpiarUmbrales(x: unknown): UmbralesEval {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out = { ...UMBRALES_EVAL } as Record<string, unknown>;
  for (const [k, , , mn, mx] of CAMPOS_UMBRAL) {
    const v = o[k], def = UMBRALES_EVAL[k];
    if (k === 'vision_limite') { if (typeof v === 'string' && SNELLEN.indexOf(v) >= 2 && SNELLEN.indexOf(v) <= 8) out[k] = v; continue; }
    const num = (y: unknown, a = mn, b = mx) => { const n = Number(y); return Number.isFinite(n) && n >= a && n <= b ? Math.round(n * 10) / 10 : null; };
    if (Array.isArray(def)) { const a = Array.isArray(v) ? [num(v[0]), num(v[1], ...DIAST)] : [null, null]; if (a[0] != null && a[1] != null) out[k] = a; }
    else { const n = num(v); if (n != null) out[k] = n; }
  }
  return out as unknown as UmbralesEval;
}

const n = (x: unknown) => { const v = Number(x); return x != null && x !== '' && Number.isFinite(v) && v > 0 ? v : null; };
const sev = (s: 'leve' | 'moderada' | 'severa' | null): SeveridadEval => s ?? 'leve';

function signos(v: Valores, imc: number | null, U: UmbralesEval): HallazgoAuto[] {
  const out: HallazgoAuto[] = [], s = n(v.sv_presion_sistolica), d = n(v.sv_presion_diastolica);
  const hta = v.ant_hipertension === true || v.ant_hipertension === 1;
  if (s && d) {
    const en = (u: readonly [number, number]) => s >= u[0] || d >= u[1];
    const pa = `${s}/${d} mmHg`;
    // Misma clasificación que el semáforo de la sección (la del CRM, ACC/AHA): grado 1 ≥130/80, grado 2 ≥140/90
    if (en(U.pa_crisis)) out.push({ clave: 'pa', seccion: 'signos', texto: `Crisis hipertensiva (${pa})`, severidad: 'severa', alerta: true, cie10: 'I10',
      recomendacion: 'Valoración médica inmediata de las cifras tensionales.', referir: 'Cardiología', estudio: 'Electrocardiograma' });
    else if (en(U.pa_e2)) out.push({ clave: 'pa', seccion: 'signos', texto: `Hipertensión grado 2 (${pa})`, severidad: 'severa', cie10: 'I10',
      recomendacion: 'Control de presión arterial y tratamiento antihipertensivo.', referir: 'Cardiología', estudio: 'Electrocardiograma' });
    else if (en(U.pa_e1)) out.push({ clave: 'pa', seccion: 'signos', texto: `Hipertensión grado 2: niveles tensionales elevados (${pa})`, severidad: 'moderada', cie10: hta ? 'I10' : 'R03.0',
      recomendacion: 'Monitoreo de la presión arterial en 2 semanas; dieta baja en sodio y actividad física.', referir: 'Medicina interna' });
    else if (en(U.pa_elevada)) out.push({ clave: 'pa', seccion: 'signos', texto: `Hipertensión grado 1 (${pa})`, severidad: 'leve', cie10: hta ? 'I10' : 'R03.0',
      recomendacion: 'Hábitos saludables y nuevo control de la presión arterial en 3 meses.' });
    else if (s >= 120 && d < 80) out.push({ clave: 'pa', seccion: 'signos', texto: `Presión arterial elevada (${pa})`, severidad: 'leve', recomendacion: 'Hábitos saludables y control anual de la presión arterial.' });
    else if (s < U.pa_baja[0] || d < U.pa_baja[1]) out.push({ clave: 'pa', seccion: 'signos', texto: `Hipotensión arterial (${pa})`, severidad: 'leve', cie10: 'I95.9',
      recomendacion: 'Hidratación adecuada; evitar cambios bruscos de posición.' });
  }
  const fc = n(v.sv_fc);
  if (fc && fc > U.fc_alta) out.push({ clave: 'fc', seccion: 'signos', texto: `Taquicardia (${fc} lpm)`, severidad: fc > 120 ? 'severa' : 'moderada', cie10: 'R00.0', estudio: 'Electrocardiograma' });
  else if (fc && fc < U.fc_baja) out.push({ clave: 'fc', seccion: 'signos', texto: `Bradicardia (${fc} lpm)`, severidad: 'leve', cie10: 'R00.1', estudio: 'Electrocardiograma' });
  const tp = n(v.sv_temperatura);
  if (tp && tp >= U.temp_fiebre) out.push({ clave: 'temp', seccion: 'signos', texto: `Fiebre (${tp} °C)`, severidad: 'moderada', cie10: 'R50.9', recomendacion: 'Reevaluar cuando ceda el cuadro febril.' });
  else if (tp && tp >= 37.3) out.push({ clave: 'temp', seccion: 'signos', texto: `Febrícula (${tp} °C)`, severidad: 'leve' });
  else if (tp && tp < 35) out.push({ clave: 'temp', seccion: 'signos', texto: `Hipotermia (${tp} °C)`, severidad: 'severa', cie10: 'R68.0' });
  else if (tp && tp < 36) out.push({ clave: 'temp', seccion: 'signos', texto: `Temperatura baja (${tp} °C)`, severidad: 'leve' });
  const fr = n(v.sv_fr); // los mismos cortes que muestra el semáforo de la sección
  if (fr && fr > 20) out.push({ clave: 'fr', seccion: 'signos', texto: `Taquipnea (${fr} rpm)`, severidad: fr > 24 ? 'severa' : 'moderada', cie10: 'R06.8' });
  else if (fr && fr < 12) out.push({ clave: 'fr', seccion: 'signos', texto: `Bradipnea (${fr} rpm)`, severidad: fr < 10 ? 'severa' : 'moderada', cie10: 'R06.8' });
  const sp = n(v.sv_spo2);
  if (sp && sp < U.spo2_baja) out.push({ clave: 'spo2', seccion: 'signos', texto: `Saturación de oxígeno baja (${sp} %)`, severidad: sp < U.spo2_critica ? 'severa' : 'moderada',
    alerta: sp < U.spo2_critica, cie10: 'R09.8', referir: 'Neumología', estudio: 'Espirometría' });
  if (imc) {
    const i = Math.round(imc * 10) / 10;
    if (imc >= U.imc_obesidad3) out.push({ clave: 'imc', seccion: 'antropo', texto: `Obesidad clase III (IMC ${i})`, severidad: 'severa', cie10: 'E66.9', referir: 'Nutrición', estudio: 'Perfil lipídico y glicemia', recomendacion: 'Plan nutricional y de actividad física supervisado.' });
    else if (imc >= U.imc_obesidad2) out.push({ clave: 'imc', seccion: 'antropo', texto: `Obesidad clase II (IMC ${i})`, severidad: 'moderada', cie10: 'E66.9', referir: 'Nutrición', estudio: 'Perfil lipídico y glicemia', recomendacion: 'Plan nutricional y de actividad física.' });
    else if (imc >= U.imc_obesidad) out.push({ clave: 'imc', seccion: 'antropo', texto: `Obesidad clase I (IMC ${i})`, severidad: 'moderada', cie10: 'E66.9', estudio: 'Perfil lipídico y glicemia', recomendacion: 'Reducción de peso con dieta y actividad física.' });
    else if (imc >= U.imc_sobrepeso) out.push({ clave: 'imc', seccion: 'antropo', texto: `Sobrepeso (IMC ${i})`, severidad: 'leve', recomendacion: 'Alimentación balanceada y actividad física regular.' });
    else if (imc < U.imc_bajo) out.push({ clave: 'imc', seccion: 'antropo', texto: `Bajo peso (IMC ${i})`, severidad: 'leve', cie10: 'R63.4', referir: 'Nutrición' });
  }
  return out;
}

function vision(ex: ExtraEval, U: UmbralesEval): HallazgoAuto[] {
  const v = ex.vision, out: HallazgoAuto[] = [], lim = SNELLEN.indexOf(U.vision_limite);
  const peor = (a: string, b: string) => Math.max(SNELLEN.indexOf(a), SNELLEN.indexOf(b));
  const sc = peor(v.od_sc, v.oi_sc), cc = peor(v.od_cc, v.oi_cc);
  if (cc >= 0 && cc >= lim) out.push({ clave: 'vision', seccion: 'vision', texto: `Disminución de la agudeza visual aun con corrección (${SNELLEN[cc]})`, severidad: cc >= SNELLEN.indexOf('20/100') ? 'severa' : 'moderada',
    cie10: 'H54.7', referir: 'Oftalmología' });
  else if (sc >= lim && cc < 0) out.push({ clave: 'vision', seccion: 'vision', texto: `Defecto refractivo ${v.lentes === 'si' ? '' : 'no corregido '}(${SNELLEN[sc]} sin corrección)`.replace('  ', ' '),
    severidad: v.lentes === 'si' ? 'leve' : 'moderada', cie10: 'H52.7', referir: 'Oftalmología', recomendacion: 'Uso de corrección óptica durante la jornada.' });
  if (v.colores === 'alterada') out.push({ clave: 'colores', seccion: 'vision', texto: 'Alteración de la visión cromática (Ishihara)', severidad: 'moderada', cie10: 'H53.5',
    recomendacion: 'Valorar tareas que dependan de distinguir colores (señales, cableado, conducción).', referir: 'Oftalmología' });
  return out;
}

/** Hallazgos automáticos de toda la evaluación. `imc` ya calculado (kg/m²); `sexo` M/F para la hemoglobina. */
export function hallazgosAuto(v: Valores, ex: ExtraEval, sexo: string, imc: number | null, U = UMBRALES_EVAL): HallazgoAuto[] {
  const out = [...signos(v, imc, U), ...vision(ex, U)];
  leerAudio(ex.pruebas.audio).forEach(([texto, , s], i) => out.push({ clave: `audio${i}`, seccion: 'audio', texto, severidad: sev(s),
    cie10: /trauma/i.test(texto) ? 'H83.3' : 'H91.9', referir: 'Otorrinolaringología', recomendacion: 'Uso de protección auditiva y audiometría de control anual.' }));
  const es = leerEspiro(ex.pruebas.espiro);
  if (es && es[1] !== 'ok') out.push({ clave: 'espiro', seccion: 'espiro', texto: es[0], severidad: sev(es[2]), cie10: 'R94.2', referir: es[2] === 'leve' ? undefined : 'Neumología',
    estudio: 'Radiografía de tórax', recomendacion: 'Evitar la exposición a polvos y humos; protección respiratoria.' });
  leerLab(ex.pruebas.lab, sexo).forEach(([texto, , s], i) => {
    const c = /prediabetes/i.test(texto) ? 'R73.0' : /diabetes/i.test(texto) ? 'E11.9' : /dislipidemia/i.test(texto) ? 'E78.5' : /anemia/i.test(texto) ? 'D64.9' : /leucocitosis/i.test(texto) ? 'D72.8' : 'R79.8';
    out.push({ clave: `lab${i}`, seccion: 'estudios', texto, severidad: sev(s), cie10: c, referir: c === 'E11.9' ? 'Endocrinología' : undefined,
      recomendacion: c === 'E11.9' || c === 'R73.0' ? 'Dieta baja en azúcares y control de glicemia.' : c === 'E78.5' ? 'Dieta baja en grasas y control del perfil lipídico.' : undefined });
  });
  const rx = ex.pruebas.rx;
  if (rx.hecha && rx.resultado === 'anormal') out.push({ clave: 'rx', seccion: 'estudios', texto: `Rayos X (${rx.tipo}) con hallazgos anormales${rx.hallazgos ? `: ${rx.hallazgos.slice(0, 120)}` : ''}`,
    severidad: 'moderada', cie10: 'R91', referir: 'Neumología' });
  if (v.ant_diabetes === true || v.ant_diabetes === 1) out.push({ clave: 'ant-dm', seccion: 'personales', texto: 'Antecedente de diabetes mellitus', severidad: 'moderada', cie10: 'E11.9', estudio: 'Glicemia y HbA1c' });
  if ((v.ant_hipertension === true || v.ant_hipertension === 1) && !out.some((h) => h.clave === 'pa' && h.cie10 === 'I10'))
    out.push({ clave: 'ant-hta', seccion: 'personales', texto: 'Antecedente de hipertensión arterial', severidad: 'leve', cie10: 'I10' });
  return out;
}

/** Nombre CIE-10 de un código del motor. */
export const nombreCie = (c: string) => CIE10_EVAL[c] ?? c;
export const ORDEN_SEV: Record<SeveridadEval, number> = { leve: 1, moderada: 2, severa: 3 };

/** Huella corta de lo que el médico vio al decidir. */
const huella = (x: string) => { let h = 5381; for (let i = 0; i < x.length; i++) h = ((h * 33) ^ x.charCodeAt(i)) >>> 0; return h.toString(36); };
/**
 * La decisión vale para lo que el médico vio (texto y severidad). Si cambia el valor vuelve a «sin verificar»: antes, quien
 * descartaba una presión de 150/95 dejaba descartada también una crisis de 195/125. Las decisiones guardadas con la clave
 * de antes ya no coinciden y se vuelven a pedir.
 */
export const claveHallazgo = (h: HallazgoAuto) => `h:${h.clave.replace(/\d+$/, '')}:${huella(`${h.severidad}|${h.texto}`)}`;
export const claveDx = (d: { codigo: string; por: string[] }) => `dx:${d.codigo}:${huella([...d.por].sort().join('|'))}`;
export const decisionDe = (h: HallazgoAuto, dec: DecisionesEval): DecisionEval | undefined => dec[claveHallazgo(h)];

/** Los automáticos que el médico no descartó (los confirmados y los aún sugeridos). */
export const autoVigentes = (auto: HallazgoAuto[], dec: DecisionesEval) => auto.filter((h) => decisionDe(h, dec) !== 'descartado');

/**
 * «Generar automáticamente» la post-evaluación: recomendaciones y estudios de los hallazgos vigentes, alertas críticas
 * (los severos o marcados como alerta, también los del médico). Suma a lo que ya había: nunca borra lo escrito a mano.
 */
export function generarPost(auto: HallazgoAuto[], medico: { texto: string; severidad: SeveridadEval }[], previo: { recomendaciones: string[]; alertas: string[]; estudios: string[] }) {
  const sumar = (a: string[], b: (string | undefined)[]) => [...new Set([...a, ...b.filter((x): x is string => !!x)])];
  return {
    recomendaciones: sumar(previo.recomendaciones, [...auto.map((h) => h.recomendacion), ...auto.filter((h) => h.referir).map((h) => `Referir a ${h.referir}: ${h.texto.charAt(0).toLowerCase()}${h.texto.slice(1)}.`)]).slice(0, 30),
    alertas: sumar(previo.alertas, [...auto.filter((h) => h.alerta || h.severidad === 'severa').map((h) => h.texto), ...medico.filter((h) => h.severidad === 'severa').map((h) => h.texto)]).slice(0, 20),
    estudios: sumar(previo.estudios, auto.map((h) => h.estudio)).slice(0, 20),
  };
}

/** Diagnósticos CIE-10 que sugieren los hallazgos vigentes (uno por código). */
export function dxSugeridos(auto: HallazgoAuto[]) {
  const m = new Map<string, { codigo: string; nombre: string; por: string[] }>();
  for (const h of auto) if (h.cie10) { const x = m.get(h.cie10) ?? { codigo: h.cie10, nombre: nombreCie(h.cie10), por: [] }; x.por.push(h.texto); m.set(h.cie10, x); }
  return [...m.values()];
}

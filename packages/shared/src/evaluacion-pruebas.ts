/**
 * Evaluación médica · pruebas (evaluacion-2b): audiometría, espirometría, valores de laboratorio y reporte de rayos X.
 * Van en la columna jsonb clinico.evaluaciones.pruebas (sql/pg/023). Las interpretaciones viven aquí para que la
 * pantalla, el PDF y luego el motor de hallazgos (2c) digan lo mismo. Orientativas: el médico decide.
 */
import { quitarEtiquetas } from './evaluacion-texto.js';

export const FRECUENCIAS = [250, 500, 1000, 2000, 3000, 4000, 6000, 8000] as const;
export type Umbrales = Record<string, number | null>;
export interface AudioEval { hecha: boolean; od: Umbrales; oi: Umbrales; equipo: string; fecha: string; obs: string }
export interface EspiroEval { hecha: boolean; fvc: number | null; fvc_pct: number | null; fev1: number | null; fev1_pct: number | null; ratio: number | null; calidad: string; obs: string }
export const LAB_VALORES: readonly [string, string, string, number, number][] = [ // [clave, texto, unidad, mín, máx]
  ['glicemia', 'Glicemia en ayunas', 'mg/dL', 20, 800], ['hba1c', 'HbA1c', '%', 3, 20], ['colesterol', 'Colesterol total', 'mg/dL', 50, 600],
  ['ldl', 'LDL', 'mg/dL', 10, 400], ['hdl', 'HDL', 'mg/dL', 5, 200], ['trigliceridos', 'Triglicéridos', 'mg/dL', 20, 3000],
  ['hemoglobina', 'Hemoglobina', 'g/dL', 3, 25], ['leucocitos', 'Leucocitos', '/µL', 500, 100000], ['creatinina', 'Creatinina', 'mg/dL', 0.1, 20],
];
/** Rango posible de cada índice de la espirometría: [nombre, mínimo, máximo, unidad]. */
export const ESPIRO_RANGO = {
  fvc: ['FVC', 0.2, 10, 'L'], fvc_pct: ['FVC (% del predicho)', 10, 200, '%'], fev1: ['FEV1', 0.1, 10, 'L'], fev1_pct: ['FEV1 (% del predicho)', 10, 200, '%'], ratio: ['FEV1/FVC', 20, 120, '%'],
} as const;
export interface LabEval { valores: Record<string, number | null>; estado: '' | 'normal' | 'alterado'; resumen: string }
export interface RxEval { hecha: boolean; tipo: string; fecha: string; radiologo: string; resultado: '' | 'normal' | 'anormal'; hallazgos: string }
export interface PruebasEval { audio: AudioEval; espiro: EspiroEval; lab: LabEval; rx: RxEval }

const vacioUmbral = (): Umbrales => Object.fromEntries(FRECUENCIAS.map((f) => [String(f), null]));
export const pruebasVacias = (): PruebasEval => ({
  audio: { hecha: false, od: vacioUmbral(), oi: vacioUmbral(), equipo: '', fecha: '', obs: '' },
  espiro: { hecha: false, fvc: null, fvc_pct: null, fev1: null, fev1_pct: null, ratio: null, calidad: '', obs: '' },
  lab: { valores: Object.fromEntries(LAB_VALORES.map(([k]) => [k, null])), estado: '', resumen: '' },
  rx: { hecha: false, tipo: 'Tórax PA', fecha: '', radiologo: '', resultado: '', hallazgos: '' },
});

type O = Record<string, unknown>;
const obj = (x: unknown): O => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : {});
const t = (x: unknown, max = 200) => quitarEtiquetas(typeof x === 'string' ? x : '').trim().slice(0, max);
const num = (x: unknown, min: number, max: number) => { const v = Number(typeof x === 'string' ? x.replace(',', '.') : x); return x !== '' && x != null && Number.isFinite(v) && v >= min && v <= max ? v : null; };
const fecha = (x: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(t(x, 10)) ? t(x, 10) : '');

/** Deja solo lo conocido y dentro de rango (umbrales de -10 a 120 dB, tal como se escribieron). */
export function limpiarPruebasEval(x: unknown): PruebasEval {
  const e = obj(x), a = obj(e.audio), s = obj(e.espiro), l = obj(e.lab), r = obj(e.rx), lv = obj(l.valores);
  const esp = (k: keyof typeof ESPIRO_RANGO) => num(s[k], ESPIRO_RANGO[k][1], ESPIRO_RANGO[k][2]);
  const umb = (u: unknown) => { const o = obj(u); return Object.fromEntries(FRECUENCIAS.map((f) => { const v = num(o[String(f)], -10, 120); return [String(f), v == null ? null : Math.round(v)]; })); };
  return {
    audio: { hecha: a.hecha === true, od: umb(a.od), oi: umb(a.oi), equipo: t(a.equipo, 120), fecha: fecha(a.fecha), obs: t(a.obs, 500) },
    espiro: { hecha: s.hecha === true, fvc: esp('fvc'), fvc_pct: esp('fvc_pct'), fev1: esp('fev1'), fev1_pct: esp('fev1_pct'),
      ratio: esp('ratio'), calidad: ['', 'A', 'B', 'C', 'D', 'E', 'F'].includes(t(s.calidad, 1)) ? t(s.calidad, 1) : '', obs: t(s.obs, 500) },
    lab: { valores: Object.fromEntries(LAB_VALORES.map(([k, , , mn, mx]) => [k, num(lv[k], mn, mx)])), estado: l.estado === 'normal' || l.estado === 'alterado' ? l.estado : '', resumen: t(l.resumen, 1000) },
    rx: { hecha: r.hecha === true, tipo: t(r.tipo, 80) || 'Tórax PA', fecha: fecha(r.fecha), radiologo: t(r.radiologo, 120),
      resultado: r.resultado === 'normal' || r.resultado === 'anormal' ? r.resultado : '', hallazgos: t(r.hallazgos, 1000) },
  };
}

export type Tono = 'ok' | 'warn' | 'danger' | 'info';
export type Lectura = [texto: string, tono: Tono, severidad: 'leve' | 'moderada' | 'severa' | null];
/** Grados de pérdida auditiva (promedio de 500, 1000, 2000 y 4000 Hz). */
export const ZONAS_AUDIO: readonly [number, number, string, string][] = [
  [-10, 25, 'Normal', '#10b981'], [26, 40, 'Leve', '#facc15'], [41, 60, 'Moderada', '#f97316'], [61, 80, 'Severa', '#ef4444'], [81, 120, 'Profunda', '#7f1d1d'],
];
/** Promedio tonal (PTA) de un oído; null si falta alguna de las 4 frecuencias. */
export function pta(u: Umbrales): number | null {
  const v = [500, 1000, 2000, 4000].map((f) => u[String(f)]);
  return v.some((x) => x == null) ? null : Math.round((v as number[]).reduce((s, x) => s + x, 0) / 4);
}
export function leerOido(u: Umbrales): Lectura | null {
  const p = pta(u);
  if (p == null) return null;
  const z = ZONAS_AUDIO.find(([a, b]) => p >= a && p <= b) ?? ZONAS_AUDIO[4]!;
  return p <= 25 ? ['Audición normal', 'ok', null] : [`Hipoacusia ${z[2].toLowerCase()}`, p <= 40 ? 'warn' : 'danger', p <= 40 ? 'leve' : p <= 60 ? 'moderada' : 'severa'];
}
/** Lecturas de la audiometría: cada oído, caída en 4000 Hz (trauma acústico) y asimetría ≥ 15 dB. */
export function leerAudio(a: AudioEval): Lectura[] {
  if (!a.hecha) return [];
  const out: Lectura[] = [];
  for (const [o, n] of [[a.od, 'OD'], [a.oi, 'OI']] as const) {
    const l = leerOido(o);
    if (l && l[1] !== 'ok') out.push([`${l[0]} ${n} (PTA ${pta(o)} dB)`, l[1], l[2]]);
    const [f2, f4, f8] = [o['2000'], o['4000'], o['8000']];
    if (f2 != null && f4 != null && f4 >= 30 && f4 - f2 >= 15 && (f8 == null || f8 < f4)) out.push([`Caída en 4000 Hz ${n}: compatible con trauma acústico`, 'warn', 'moderada']);
  }
  const [pd, pi] = [pta(a.od), pta(a.oi)];
  if (pd != null && pi != null && Math.abs(pd - pi) >= 15) out.push([`Asimetría auditiva de ${Math.abs(pd - pi)} dB entre oídos`, 'warn', 'moderada']);
  return out;
}
/** Patrón espirométrico (FEV1/FVC < 70 % obstructivo; FVC < 80 % restrictivo; ambos, mixto) y su gravedad por FEV1 %. */
export function leerEspiro(s: EspiroEval): Lectura | null {
  if (!s.hecha || s.ratio == null) return null;
  const obs = s.ratio < 70, res = s.fvc_pct != null && s.fvc_pct < 80;
  if (!obs && !res) return ['Espirometría normal', 'ok', null];
  const f = s.fev1_pct, grav = f == null ? '' : f >= 80 ? 'leve' : f >= 50 ? 'moderado' : f >= 30 ? 'grave' : 'muy grave';
  const sev = f == null || f >= 80 ? 'leve' : f >= 50 ? 'moderada' : 'severa';
  return [`Patrón ${obs && res ? 'mixto' : obs ? 'obstructivo' : 'restrictivo'}${grav ? ` ${grav}` : ''}`, sev === 'leve' ? 'warn' : 'danger', sev];
}
/** Valores de laboratorio fuera de rango (adultos), con el sexo para la hemoglobina. */
export function leerLab(l: LabEval, sexo: string): Lectura[] {
  const v = l.valores, out: Lectura[] = [];
  const g = v.glicemia, a1 = v.hba1c;
  if ((g != null && g >= 126) || (a1 != null && a1 >= 6.5)) out.push([`Glicemia/HbA1c en rango de diabetes${g != null ? ` (${g} mg/dL)` : ''}`, 'danger', 'severa']);
  else if ((g != null && g >= 100) || (a1 != null && a1 >= 5.7)) out.push([`Glicemia/HbA1c en rango de prediabetes${g != null ? ` (${g} mg/dL)` : ''}`, 'warn', 'moderada']);
  if ((v.colesterol != null && v.colesterol >= 240) || (v.ldl != null && v.ldl >= 160) || (v.trigliceridos != null && v.trigliceridos >= 200)) out.push(['Dislipidemia', 'warn', 'moderada']);
  const hbMin = sexo === 'F' ? 12 : 13;
  if (v.hemoglobina != null && v.hemoglobina < hbMin) out.push([`Anemia (Hb ${v.hemoglobina} g/dL)`, v.hemoglobina < hbMin - 3 ? 'danger' : 'warn', v.hemoglobina < hbMin - 3 ? 'severa' : 'moderada']);
  if (v.leucocitos != null && v.leucocitos > 11000) out.push([`Leucocitosis (${v.leucocitos}/µL)`, 'warn', 'moderada']);
  if (v.creatinina != null && v.creatinina > 1.3) out.push([`Creatinina elevada (${v.creatinina} mg/dL)`, 'warn', 'moderada']);
  return out;
}

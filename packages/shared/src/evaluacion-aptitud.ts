/**
 * Evaluación médica · aptitud (evaluacion-2c parte 2, paso 14 del flujo de Carlos): la sugerencia automática por la
 * severidad de los hallazgos y la decisión final del médico en 2 pasos (1: Apto / Apto con restricciones / Pendiente /
 * No apto · 2: temporal o permanente, restricciones y recomendaciones). Va en la columna jsonb aptitud_det (sql/pg/026);
 * el valor de siempre sigue en `aptitud` y el texto libre en `aptitud_restricciones` (PDF y reportes del CRM).
 */
import type { HallazgoAuto } from './evaluacion-motor.js';
import type { SeveridadEval } from './evaluacion-extra.js';
import { quitarEtiquetas } from './evaluacion-texto.js';

export interface AptitudDet { tipo: '' | 'temporal' | 'permanente'; revision: string; restricciones: string[]; recomendaciones: string[] }
export const aptitudDetVacia = (): AptitudDet => ({ tipo: '', revision: '', restricciones: [], recomendaciones: [] });

/** Restricciones de catálogo: [clave, texto]. */
export const RESTRICCIONES_EVAL: readonly [string, string][] = [
  ['alturas', 'No realizar trabajo en alturas'], ['cargas', 'No levantar cargas mayores de 15 kg'], ['esfuerzo', 'Evitar esfuerzo físico intenso'],
  ['conduccion', 'No conducir vehículos de la empresa'], ['nocturno', 'No asignar turnos nocturnos'], ['confinados', 'No ingresar a espacios confinados'],
  ['ruido_epp', 'Uso obligatorio de protección auditiva'], ['lentes', 'Uso obligatorio de corrección óptica durante la jornada'],
  ['colores', 'No asignar tareas que dependan de distinguir colores'], ['respiratoria', 'Uso obligatorio de protección respiratoria; evitar polvos y humos'],
  ['quimicos', 'Evitar exposición a sustancias químicas'], ['electrico', 'No realizar trabajos eléctricos energizados'],
];
const R = Object.fromEntries(RESTRICCIONES_EVAL);
export const textoRestriccion = (k: string) => R[k] ?? k;

/** Restricción sugerida por cada hallazgo automático (por su clave). */
function restriccionDe(h: HallazgoAuto): string[] {
  if (h.clave.startsWith('audio')) return ['ruido_epp'];
  if (h.clave === 'vision') return ['lentes', ...(h.severidad === 'severa' ? ['conduccion'] : [])];
  if (h.clave === 'colores') return ['colores', 'electrico'];
  if (h.clave === 'espiro' || h.clave === 'spo2') return ['respiratoria', ...(h.severidad === 'severa' ? ['esfuerzo'] : [])];
  if (h.clave === 'pa' && h.severidad !== 'leve') return ['alturas', ...(h.severidad === 'severa' ? ['esfuerzo', 'conduccion'] : [])];
  if (h.clave === 'imc' && h.severidad !== 'leve') return ['esfuerzo', ...(h.severidad === 'severa' ? ['alturas'] : [])];
  if (h.clave === 'fc' && h.severidad === 'severa') return ['esfuerzo', 'alturas'];
  return [];
}

export interface AptitudSugerida { valor: 'apto' | 'apto_restricciones' | 'pendiente' | 'no_apto'; motivo: string; restricciones: string[]; peor: SeveridadEval | null }

/**
 * Sugerencia por severidad: sin hallazgos o solo leves → Apto; alguno moderado → Apto con restricciones; alguno severo →
 * Pendiente de evaluación complementaria; una alerta crítica → No apto (hasta resolverla). Siempre decide el médico.
 */
export function aptitudSugerida(auto: HallazgoAuto[], medico: { severidad: SeveridadEval }[]): AptitudSugerida {
  const sev = [...auto.map((h) => h.severidad), ...medico.map((h) => h.severidad)];
  const peor: SeveridadEval | null = sev.includes('severa') ? 'severa' : sev.includes('moderada') ? 'moderada' : sev.includes('leve') ? 'leve' : null;
  const restricciones = [...new Set(auto.flatMap(restriccionDe))];
  if (auto.some((h) => h.alerta)) return { valor: 'no_apto', motivo: 'Hay una alerta crítica que debe resolverse antes de trabajar.', restricciones, peor };
  if (peor === 'severa') return { valor: 'pendiente', motivo: 'Hay hallazgos severos: conviene completar la evaluación con el especialista.', restricciones, peor };
  if (peor === 'moderada') return { valor: 'apto_restricciones', motivo: 'Hay hallazgos moderados que piden restricciones o recomendaciones.', restricciones, peor };
  return { valor: 'apto', motivo: peor ? 'Solo hay hallazgos leves.' : 'No hay hallazgos fuera de rango.', restricciones, peor };
}

type O = Record<string, unknown>;
const t = (x: unknown, max: number) => quitarEtiquetas(typeof x === 'string' ? x : '').replace(/\s+/g, ' ').trim().slice(0, max);
export function limpiarAptitudDet(x: unknown): AptitudDet {
  const o: O = x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : {};
  const claves = RESTRICCIONES_EVAL.map(([k]) => k);
  return {
    tipo: o.tipo === 'temporal' || o.tipo === 'permanente' ? o.tipo : '',
    revision: o.tipo === 'temporal' && /^\d{4}-\d{2}-\d{2}$/.test(t(o.revision, 10)) ? t(o.revision, 10) : '',
    restricciones: [...new Set((Array.isArray(o.restricciones) ? o.restricciones : []).map((r) => t(r, 200)).filter((r) => claves.includes(r) || r.length > 2))].slice(0, 20),
    recomendaciones: [...new Set((Array.isArray(o.recomendaciones) ? o.recomendaciones : []).map((r) => t(r, 300)).filter(Boolean))].slice(0, 20),
  };
}
/** Texto de la aptitud para `aptitud_restricciones` (PDF y reportes): tipo, restricciones y recomendaciones. */
export function textoAptitud(a: AptitudDet, libre: string) {
  const partes = [
    a.tipo ? `Restricción ${a.tipo}${a.tipo === 'temporal' && a.revision ? ` (revisión: ${a.revision.split('-').reverse().join('/')})` : ''}.` : '',
    ...a.restricciones.map((r) => `${textoRestriccion(r)}.`), ...a.recomendaciones.map((r) => (r.endsWith('.') ? r : `${r}.`)), libre.trim(),
  ].filter(Boolean);
  return [...new Set(partes)].join(' ').slice(0, 1000);
}

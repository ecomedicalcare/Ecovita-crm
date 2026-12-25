/**
 * Evaluación médica · reglas que la pantalla y la API revisan igual (25-dic-2026): lo que está fuera de lo posible o a
 * medias se rechaza con el nombre del campo, nunca se recorta ni se borra en silencio (una saturación de 980 se guardaba
 * como 100 %, y una alergia con reacción pero sin agente desaparecía).
 */
import type { GuardarEval } from './evaluacion-form.js';
import { ESPIRO_RANGO, FRECUENCIAS, LAB_VALORES } from './evaluacion-pruebas.js';

/** Rango posible (no el normal) de cada cifra: [nombre, mínimo, máximo, unidad]. Peso en kg y talla en cm. */
export const RANGOS_EVAL: Record<string, readonly [string, number, number, string]> = {
  sv_presion_sistolica: ['Presión arterial sistólica', 50, 300, 'mmHg'], sv_presion_diastolica: ['Presión arterial diastólica', 30, 200, 'mmHg'],
  sv_fc: ['Frecuencia cardíaca', 20, 300, 'lpm'], sv_fr: ['Frecuencia respiratoria', 5, 60, 'rpm'], sv_temperatura: ['Temperatura', 30, 45, '°C'],
  sv_spo2: ['Saturación de oxígeno', 50, 100, '%'], sv_peso: ['Peso', 1, 400, 'kg'], sv_talla: ['Talla', 40, 250, 'cm'],
  gineco_menarquia_edad: ['Edad de menarquia', 6, 25, 'años'],
};
const LBS = 2.20462;
type O = Record<string, unknown>;
const obj = (x: unknown): O => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : {});
const lista = (x: unknown): O[] => (Array.isArray(x) ? x.map(obj) : []);
const cifra = (x: unknown) => { const n = Number(typeof x === 'string' ? x.replace(',', '.') : x); return x == null || x === '' || !Number.isFinite(n) ? null : n; };
const hay = (x: unknown) => String(x ?? '').trim() !== '';

export interface ErrorEval { campo: string; seccion: string; mensaje: string }

/** Cifras fuera de lo posible (vacío o 0 es «sin dato»). */
export function fueraDeLoPosible(g: Pick<GuardarEval, 'valores' | 'extra' | 'peso_unidad'>): ErrorEval[] {
  const out: ErrorEval[] = [], v = obj(g.valores), p = obj(obj(g.extra).pruebas);
  const revisar = (campo: string, seccion: string, x: number | null, [nombre, mn, mx, u]: readonly [string, number, number, string]) => {
    if (x != null && (x < mn || x > mx)) out.push({ campo, seccion, mensaje: `${nombre}: ${x} está fuera de lo posible (${mn} a ${mx}${u ? ` ${u}` : ''}).` });
  };
  for (const [c, r] of Object.entries(RANGOS_EVAL)) {
    let x = cifra(v[c]);
    if (x === 0) x = null;
    if (x != null && c === 'sv_peso' && g.peso_unidad === 'lbs') x = Math.round((x / LBS) * 10) / 10;
    revisar(c, c.startsWith('gineco') ? 'gineco' : c === 'sv_peso' || c === 'sv_talla' ? 'antropo' : 'signos', x, r);
  }
  const audio = obj(p.audio), espiro = obj(p.espiro), lab = obj(obj(p.lab).valores);
  if (audio.hecha === true) for (const [o, t] of [['od', 'derecho'], ['oi', 'izquierdo']] as const)
    for (const f of FRECUENCIAS) revisar(`audio.${o}.${f}`, 'audio', cifra(obj(audio[o])[String(f)]), [`Audiometría, oído ${t} a ${f} Hz`, -10, 120, 'dB']);
  if (espiro.hecha === true) for (const [c, r] of Object.entries(ESPIRO_RANGO)) revisar(`espiro.${c}`, 'espiro', cifra(espiro[c]), r);
  for (const [k, t, u, mn, mx] of LAB_VALORES) revisar(`lab.${k}`, 'estudios', cifra(lab[k]), [t, mn, mx, u]);
  return out;
}

/** Filas con datos pero sin lo que las identifica: al guardar se perdían. La fila vacía del todo sí se descarta. */
export function filasIncompletas(extra: unknown): ErrorEval[] {
  const e = obj(extra), out: ErrorEval[] = [];
  lista(obj(e.quirurgicos).lista).forEach((c, i) => { if (!hay(c.procedimiento) && (hay(c.anio) || hay(c.obs))) out.push({ campo: `cirugia.${i}`, seccion: 'quirurgicos', mensaje: `Escribe el procedimiento de la cirugía ${i + 1} o quítala.` }); });
  lista(obj(e.alergias).lista).forEach((a, i) => { if (!hay(a.agente) && (hay(a.reaccion) || hay(a.severidad))) out.push({ campo: `alergia.${i}`, seccion: 'quirurgicos', mensaje: `Escribe a qué es la alergia ${i + 1} o quítala.` }); });
  lista(obj(e.laborales).puestos).forEach((p, i) => { if (!hay(p.puesto) && !hay(p.empresa) && (hay(p.anios) || (Array.isArray(p.riesgos) && p.riesgos.length))) out.push({ campo: `puesto.${i}`, seccion: 'laborales', mensaje: `Escribe el puesto o la empresa del trabajo anterior ${i + 1} o quítalo.` }); });
  return out;
}
/** Correos a los que se mandan resultados: uno mal escrito se guardaba y el envío fallaba después. */
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function correosMalos(v: O): ErrorEval[] {
  return ([['lab_correo', 'motivo', 'El correo de Recursos Humanos'], ['aut_correo', 'obs', 'El correo autorizado']] as const)
    .filter(([c]) => hay(v[c]) && !CORREO.test(String(v[c]).trim())).map(([campo, seccion, t]) => ({ campo, seccion, mensaje: `${t} no es válido: «${String(v[campo]).trim()}».` }));
}
export const revisarEval = (g: Pick<GuardarEval, 'valores' | 'extra' | 'peso_unidad'>): ErrorEval[] => [...fueraDeLoPosible(g), ...filasIncompletas(g.extra), ...correosMalos(obj(g.valores))];

/**
 * Lo que exige «Completar y firmar» además del médico (Carlos, 25-dic-2026): toda evaluación lleva la firma del paciente y
 * las laborales, además, su conclusión de aptitud. Lo usan el modal de firmar y la API; el borrador se guarda sin eso.
 */
export function faltaParaFirmar(e: { laboral: boolean; aptitud: unknown; firma: unknown }): ErrorEval[] {
  const out: ErrorEval[] = [];
  if (e.laboral && !hay(e.aptitud)) out.push({ campo: 'aptitud', seccion: 'obs', mensaje: 'Falta la conclusión de aptitud: es una evaluación laboral.' });
  if (!hay(e.firma)) out.push({ campo: 'firma_paciente_img', seccion: 'obs', mensaje: 'Falta la firma del paciente.' });
  return out;
}

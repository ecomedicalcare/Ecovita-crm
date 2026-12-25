import { FRECUENCIAS, LAB_VALORES, type Umbrales } from './evaluacion-pruebas.js';

/**
 * Evaluación médica · adjuntos y «Extraer datos» (evaluacion-2b parte 2). Cada reporte adjunto lleva una categoría; la
 * lectura local saca el texto del PDF y lo busca aquí con reglas por prueba. La IA externa (opcional, decisión de Carlos
 * del 19-nov-2026) devuelve el mismo formato. Nada se guarda sin que el médico lo confirme.
 */
export const CATEGORIAS_ARCHIVO: readonly [string, string, string][] = [
  ['audiometria', 'Audiometría', 'ear'], ['espirometria', 'Espirometría', 'wind'], ['laboratorio', 'Laboratorio', 'flask-conical'],
  ['rayos_x', 'Rayos X', 'bone'], ['otro', 'Otro estudio', 'file'],
];
export interface ArchivoEval { id: number; nombre: string; ext: string; categoria: string; fecha: string | null; kb: number }
export interface Extraido {
  categoria: string; fuente: 'local' | 'ia'; encontrados: number; aviso?: string;
  audio?: { od: Umbrales; oi: Umbrales };
  espiro?: { fvc: number | null; fvc_pct: number | null; fev1: number | null; fev1_pct: number | null; ratio: number | null };
  lab?: Record<string, number | null>;
  rx?: { resultado: '' | 'normal' | 'anormal'; hallazgos: string };
}
export interface EstadoIaEval { permitida: boolean; lista: boolean; proveedor: string; puedeConfigurar: boolean }

const num = (s: string) => Number(s.replace(',', '.'));
const lineas = (t: string) => t.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

/** Audiometría: una fila de frecuencias (250 500 1k…) y debajo las de cada oído (OD/Derecho, OI/Izquierdo). */
function leerAudio(t: string): Extraido['audio'] | undefined {
  const L = lineas(t), aHz = (x: string) => (/k$/i.test(x) ? num(x) * 1000 : num(x));
  let cab: number[] | null = null;
  const out: { od: Umbrales; oi: Umbrales } = { od: {}, oi: {} };
  for (const l of L) {
    const f = (l.match(/\b\d+(?:[.,]\d)?k?\b/gi) ?? []).map(aHz).filter((x) => (FRECUENCIAS as readonly number[]).includes(x));
    if (f.length >= 5 && !/(OD|OI|derech|izquier|right|left)/i.test(l)) { cab = f; continue; }
    const lado = /\b(OD|derech[oa]|right)\b/i.test(l) ? 'od' : /\b(OI|izquierd[oa]|left)\b/i.test(l) ? 'oi' : null;
    if (!lado) continue;
    const v = (l.replace(/^[^\d-]*/, '').match(/-?\d{1,3}/g) ?? []).map(Number).filter((x) => x >= -10 && x <= 120);
    const fr = cab && v.length >= cab.length ? cab : v.length === 8 ? [...FRECUENCIAS] : v.length === 6 ? [250, 500, 1000, 2000, 4000, 8000] : null;
    if (fr) fr.forEach((hz, i) => { out[lado][String(hz)] = v[i]!; });
  }
  return Object.keys(out.od).length || Object.keys(out.oi).length ? out : undefined;
}
/** Espirometría: en la línea de cada índice, el valor en litros y el % del predicho. */
function leerEspiro(t: string): Extraido['espiro'] | undefined {
  const L = lineas(t);
  const fila = (re: RegExp) => L.find((l) => re.test(l)) ?? '';
  const nums = (l: string) => (l.replace(/FEV ?1|FVC/gi, ' ').match(/\d+(?:[.,]\d+)?\s*%?/g) ?? []).map((x) => ({ v: num(x.replace('%', '').trim()), pct: x.includes('%') }));
  const litros = (l: string) => nums(l).find((x) => !x.pct && x.v > 0.2 && x.v < 10)?.v ?? null;
  const pct = (l: string) => nums(l).find((x) => x.pct || (x.v >= 30 && x.v <= 150 && Number.isInteger(x.v)))?.v ?? null;
  const fvc = fila(/\bFVC\b(?!\s*\/)/i), fev1 = fila(/\bFEV ?1\b(?!\s*\/)/i), ratio = fila(/FEV ?1\s*\/\s*FVC/i);
  const r = { fvc: litros(fvc), fvc_pct: pct(fvc), fev1: litros(fev1), fev1_pct: pct(fev1), ratio: nums(ratio).find((x) => x.v >= 20 && x.v <= 120)?.v ?? null };
  if (r.ratio == null && r.fvc && r.fev1) r.ratio = Math.round((r.fev1 / r.fvc) * 1000) / 10;
  return Object.values(r).some((x) => x != null) ? r : undefined;
}
const SINONIMOS: Record<string, RegExp> = {
  glicemia: /\b(glucosa|glicemia|glucemia)\b/i, hba1c: /\b(hba1c|a1c|hemoglobina glicosilada)\b/i, colesterol: /\bcolesterol(?! *(hdl|ldl))\b/i,
  ldl: /\b(ldl|colesterol ldl)\b/i, hdl: /\b(hdl|colesterol hdl)\b/i, trigliceridos: /\btrigl[ií]c[eé]ridos\b/i,
  hemoglobina: /\b(hemoglobina|hgb)\b(?! *glicosilada)/i, leucocitos: /\b(leucocitos|wbc|gl[oó]bulos blancos)\b/i, creatinina: /\bcreatinina\b/i,
};
/** Las unidades traen números que no son el resultado: ×10³/µL, x10^3, 10*3, 1.73 m². */
const sinUnidades = (l: string) => l.replace(/[x×*]?\s*10\s*(?:[\^*]\s*\d+|[³⁶⁹])/gi, ' ').replace(/1[.,]73\s*m(?:2|²)/gi, ' ');
/**
 * Laboratorio: el número que sigue al nombre del análisis (y antes del análisis siguiente, si van varios en la línea). Si
 * ese valor está fuera de lo posible no se toma otro: el de al lado puede ser el rango de referencia u otro análisis.
 */
function leerLab(t: string): Extraido['lab'] | undefined {
  const L = lineas(t), out: Record<string, number | null> = {};
  for (const [k, , , mn, mx] of LAB_VALORES) {
    const l = L.find((x) => SINONIMOS[k]!.test(x));
    if (!l) continue;
    const m = SINONIMOS[k]!.exec(l)!, sigue = sinUnidades(l.slice(m.index + m[0].length));
    const corte = Math.min(...Object.entries(SINONIMOS).filter(([o]) => o !== k).map(([, re]) => { const i = sigue.search(re); return i < 0 ? sigue.length : i; }));
    const n = /\d+(?:[.,]\d+)?/.exec(sigue.slice(0, corte));
    let v = n ? num(n[0]) : undefined;
    if (v != null && k === 'leucocitos' && v < 100) v = Math.round(v * 1000); // 7.5 (×10³/µL) → 7500
    if (v != null && v >= mn && v <= mx) out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}
/** Rayos X: la conclusión o impresión del radiólogo. */
function leerRx(t: string): Extraido['rx'] | undefined {
  const m = /(conclusi[oó]n|impresi[oó]n( diagn[oó]stica)?|hallazgos)\s*:?\s*([\s\S]{5,600})/i.exec(t);
  if (!m) return undefined;
  const h = m[3]!.replace(/\s+/g, ' ').trim().slice(0, 1000);
  const anormal = /(opacidad|infiltrad|n[oó]dul|derrame|engrosamiento|cardiomegalia|fractura|masa|consolidaci|atelectasia|fibrosis|calcificaci|escoliosis|espondil|osteofit|pinzamiento)/i.test(h);
  const normal = /(sin (hallazgos|alteraciones|evidencia)|estudio normal|dentro de l[ií]mites normales)/i.test(h);
  return { resultado: anormal ? 'anormal' : normal ? 'normal' : '', hallazgos: h };
}

/** Lectura local de un texto ya extraído del PDF según la categoría del archivo. */
export function leerTexto(categoria: string, t: string): Extraido {
  const r: Extraido = { categoria, fuente: 'local', encontrados: 0 };
  if (categoria === 'audiometria') r.audio = leerAudio(t);
  else if (categoria === 'espirometria') r.espiro = leerEspiro(t);
  else if (categoria === 'laboratorio') r.lab = leerLab(t);
  else if (categoria === 'rayos_x') r.rx = leerRx(t);
  r.encontrados = contar(r);
  return r;
}
export function contar(r: Extraido): number {
  return (r.audio ? Object.keys(r.audio.od).length + Object.keys(r.audio.oi).length : 0)
    + (r.espiro ? Object.values(r.espiro).filter((x) => x != null).length : 0)
    + (r.lab ? Object.values(r.lab).filter((x) => x != null).length : 0) + (r.rx?.hallazgos ? 1 : 0);
}

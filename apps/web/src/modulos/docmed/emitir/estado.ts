import type { MedDoc, SignosDoc } from '@ecovita/shared';

/** Estado y reglas del modal «Emitir» (Modal de indicaciones.js): chips de la plantilla, líneas del texto y medicamentos. */
export type Med = Required<Omit<MedDoc, 'vademecum_id'>> & { vademecum_id: number | null; _k: string; dosis_usual?: string };
export const VIAS: [string, string][] = [['oral', 'Oral'], ['sublingual', 'Sublingual'], ['intramuscular', 'Intramuscular (IM)'], ['intravenosa', 'Intravenosa (IV)'],
  ['subcutánea', 'Subcutánea (SC)'], ['tópica', 'Tópica'], ['inhalatoria', 'Inhalatoria'], ['oftálmica', 'Oftálmica'], ['ótica', 'Ótica'], ['nasal', 'Nasal'], ['rectal', 'Rectal'], ['vaginal', 'Vaginal']];
export const FRECS = ['cada 6 horas', 'cada 8 horas', 'cada 12 horas', 'cada 24 horas', 'en la noche', 'si dolor o fiebre'];
export const DURS = ['3 días', '5 días', '7 días', '10 días', '14 días', '30 días', 'uso continuo'];

export const nuevoMed = (m: Partial<Med>): Med => ({
  vademecum_id: null, nombre_medicamento: '', principio_activo: '', concentracion: '', forma_farmaceutica: '', es_controlado: false, dosis: '', via_administracion: 'oral',
  frecuencia: '', duracion: '', cantidad_total: '', instrucciones_esp: '', ...m, _k: Math.random().toString(36).slice(2),
});
/** Las «- X» de la plantilla que sirven como chips (sin espacios en blanco tipo ____ y no más de 90 letras). */
export const lineasPlantilla = (texto: string) => texto.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[-•*]\s*\S/.test(l))
  .map((l) => l.replace(/^[-•*]\s*/, '')).filter((l) => !/_{2,}/.test(l) && l.length <= 90);
export const lineasTexto = (t: string) => t.split(/\r?\n/).map((l) => l.trim().replace(/^[-•*]\s*/, '').toLowerCase()).filter(Boolean);
/** Toca un chip: agrega «- X» al final o quita esa línea. */
export function alternarLinea(txt: string, l: string) {
  const ls = txt.split(/\r?\n/);
  const i = ls.findIndex((x) => x.trim().replace(/^[-•*]\s*/, '').toLowerCase() === l.toLowerCase());
  if (i >= 0) ls.splice(i, 1);
  else { if (!txt.trim()) ls.length = 0; ls.push(`- ${l}`); }
  return ls.filter((x, j, arr) => !(x.trim() === '' && j === arr.length - 1)).join('\n');
}
/** «Instrucciones de siempre» (Configuraciones): un toque las agrega al final, otro las quita. */
export function alternarInstr(txt: string, instr: string) {
  return txt.includes(instr) ? txt.replace(instr, '').replace(/\n{3,}/g, '\n\n').trim() : txt.trim() ? `${txt.trimEnd()}\n\n${instr}` : instr;
}
export interface Signos extends Required<Omit<SignosDoc, 'spo2'>> { spo2: string }
export const SIGNOS0: Signos = { peso: '', peso_u: 'lb', talla: '', ta: '', fc: '', fr: '', temp: '', spo2: '' };
export const signosLimpios = (s: Signos): SignosDoc => {
  const o: Record<string, string> = {};
  for (const k of ['peso', 'talla', 'ta', 'fc', 'fr', 'temp', 'spo2'] as const) if (s[k].trim()) o[k] = s[k].trim();
  if (o.peso) o.peso_u = s.peso_u;
  return o as SignosDoc;
};

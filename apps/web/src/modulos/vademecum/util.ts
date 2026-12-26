import type { MedFila } from '@ecovita/shared';

/** Piezas del Vademécum (vademecum.js): vías, tipo del medicamento, color de categoría, ícono por forma y la pauta. */
export const VIAS: Record<string, string> = { oral: 'Vía oral', sublingual: 'Sublingual', intramuscular: 'Intramuscular', intravenosa: 'Intravenosa', 'subcutánea': 'Subcutánea',
  'tópica': 'Tópica', inhalatoria: 'Inhalatoria', rectal: 'Rectal', vaginal: 'Vaginal', 'oftálmica': 'Oftálmica', 'ótica': 'Ótica', nasal: 'Nasal' };
export const VIAS_FORM: [string, string][] = [['oral', 'Oral'], ['sublingual', 'Sublingual'], ['intramuscular', 'Intramuscular (IM)'], ['intravenosa', 'Intravenosa (IV)'],
  ['subcutánea', 'Subcutánea (SC)'], ['tópica', 'Tópica'], ['inhalatoria', 'Inhalatoria'], ['oftálmica', 'Oftálmica'], ['ótica', 'Ótica'], ['nasal', 'Nasal'], ['rectal', 'Rectal'], ['vaginal', 'Vaginal']];
export const FORMAS = ['Tableta', 'Tableta masticable', 'Tableta recubierta', 'Cápsula', 'Jarabe', 'Suspensión', 'Gotas', 'Inyectable', 'Solución', 'Crema', 'Ungüento', 'Gel',
  'Parche', 'Inhalador', 'Nebulización', 'Supositorio', 'Óvulo', 'Gotas oftálmicas', 'Gotas óticas', 'Spray nasal', 'Polvo', 'Sobre'];
export const FRECS = ['cada 4 horas', 'cada 6 horas', 'cada 8 horas', 'cada 12 horas', 'cada 24 horas', 'en la noche', 'si dolor o fiebre', 'dosis única'];
export const DURS = ['1 día', '3 días', '5 días', '7 días', '10 días', '14 días', '30 días', 'uso continuo'];
const PALETA = ['#059669', '#2563eb', '#7c3aed', '#db2777', '#d97706', '#0891b2', '#4f46e5', '#65a30d', '#e11d48', '#0d9488', '#9333ea', '#ea580c'];

export const colorCat = (c: string | null | undefined) => {
  if (!c) return '#64748b';
  let h = 0;
  for (const ch of c) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length]!;
};
export function icoForma(f: string | null | undefined) {
  const s = (f ?? '').toLowerCase();
  if (/jarabe|suspensi|soluci|gotas|elixir/.test(s)) return 'flask-conical';
  if (/inyect|ampolla|vial/.test(s)) return 'syringe';
  if (/crema|ung|gel|pomada/.test(s)) return 'droplet';
  if (/inhal|nebul|spray|aerosol/.test(s)) return 'wind';
  if (/parche/.test(s)) return 'bandage';
  return 'pill';
}
import type { Tono } from '@/components/ecognia/tonos';
/** Tipo de medicamento: color de la fila (k), texto, tono de su insignia e ícono. */
type Tipo = { k: string; t: string; tono: Tono; i: string };
export const tipoMed = (m: Pick<MedFila, 'es_controlado' | 'requiere_receta'>): Tipo => (m.es_controlado ? { k: '#dc2626', t: 'Controlado', tono: 'peligro', i: 'shield-alert' }
  : m.requiere_receta ? { k: '#2563eb', t: 'Con receta', tono: 'info', i: 'file-text' } : { k: '#0d9488', t: 'Venta libre', tono: 'ok', i: 'shopping-cart' });

/** Pauta tal como saldrá en la receta: «1 tableta · vía oral · cada 8 horas · por 7 días». */
export function sig(m: { dosis_usual?: string | null; via_usual?: string | null; frecuencia_usual?: string | null; duracion_usual?: string | null }, conDosis = false) {
  const p: string[] = [];
  if (conDosis && m.dosis_usual) p.push(m.dosis_usual);
  if (m.via_usual) p.push((VIAS[m.via_usual] ?? m.via_usual).replace(/^Vía /, 'vía '));
  if (m.frecuencia_usual) p.push(m.frecuencia_usual);
  if (m.duracion_usual) p.push(/^(uso|tratamiento|indefin|continuo|hasta)/i.test(m.duracion_usual) ? m.duracion_usual : `por ${m.duracion_usual}`);
  return p.join(' · ');
}
export const urlRecetar = (id: number) => `/recetas?nueva=receta&med=${id}`;
export const VISTAS = [
  { valor: 'todos', etiqueta: 'Todos', icono: 'layers', color: '#059669' }, { valor: 'receta', etiqueta: 'Requieren receta', icono: 'file-text', color: '#2563eb' },
  { valor: 'libre', etiqueta: 'Venta libre', icono: 'shopping-cart', color: '#0d9488' }, { valor: 'controlados', etiqueta: 'Controlados', icono: 'shield-alert', color: '#dc2626' },
  { valor: 'incompletos', etiqueta: 'Fichas incompletas', icono: 'clipboard-pen-line', color: '#d97706' }, { valor: 'inactivos', etiqueta: 'Desactivados', icono: 'eye-off', color: '#64748b' },
];

/** Piezas comunes de los documentos de Pacientes (hc_edad_txt, textos vacíos). */
export const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
export const nulo = (v: unknown) => txt(v) || null;
export const fechaOk = (v: unknown) => {
  const s = txt(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !s.startsWith('0000') ? s : null;
};

/** «34 años» · «1 año y 3 m» · «8 meses» · «12 días» (hc_edad_txt). */
export function edadTxt(fn: string | null): string {
  if (!fn) return '';
  const n = new Date(`${fn}T00:00:00`);
  const h = new Date();
  let m = (h.getFullYear() - n.getFullYear()) * 12 + (h.getMonth() - n.getMonth());
  if (h.getDate() < n.getDate()) m--;
  if (m < 0) return '';
  const y = Math.floor(m / 12);
  const r = m % 12;
  if (y >= 2) return `${y} años`;
  if (y === 1) return `1 año${r ? ` y ${r} m` : ''}`;
  if (m >= 1) return `${m} mes${m > 1 ? 'es' : ''}`;
  const d = Math.floor((h.getTime() - n.getTime()) / 86_400_000);
  return `${d} día${d === 1 ? '' : 's'}`;
}

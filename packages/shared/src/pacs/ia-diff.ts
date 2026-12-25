/**
 * ia-inf-2 (plan-informe-pacs §C1): «Ver cambios» antes de insertar lo que propone la IA. Compara palabra por palabra
 * (LCS) el texto plano de lo escrito con el de la propuesta. Para textos largos (más de 1500 palabras por lado) se
 * compara por oraciones, que alcanza para ver qué cambió sin trabar la pantalla.
 */
export type TramoDiff = { t: '=' | '+' | '-'; v: string };

const trozos = (s: string, porOracion: boolean) => (porOracion ? s.match(/[^.!?\s][^.!?\n]*[.!?]?|\s+/g) : s.match(/\s+|[^\s]+/g)) ?? [];

/** Tramos iguales, agregados y quitados entre dos textos planos. */
export function diffTexto(a: string, b: string): TramoDiff[] {
  const pal = (s: string) => (s.match(/[^\s]+/g) ?? []).length;
  const porOracion = Math.max(pal(a), pal(b)) > 1500;
  const x = trozos(a, porOracion), y = trozos(b, porOracion), n = x.length, m = y.length;
  // tabla de LCS de abajo hacia arriba (Uint16 alcanza: a lo sumo ~3000 trozos por lado)
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i]![j] = x[i] === y[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const r: TramoDiff[] = [];
  const poner = (t: TramoDiff['t'], v: string) => { const u = r[r.length - 1]; if (u && u.t === t) u.v += v; else r.push({ t, v }); };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) { poner('=', x[i]!); i++; j++; }
    else if (L[i + 1]![j]! >= L[i]![j + 1]!) poner('-', x[i++]!);
    else poner('+', y[j++]!);
  }
  while (i < n) poner('-', x[i++]!);
  while (j < m) poner('+', y[j++]!);
  return r;
}

/** ¿Cambió algo más que espacios? */
export const hayCambios = (d: TramoDiff[]) => d.some((t) => t.t !== '=' && t.v.trim() !== '');

const escTexto = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/**
 * Aplica una corrección de «Revisar» (buscar → reemplazar) en el HTML de una sección: solo si el texto aparece tal cual
 * dentro de un mismo tramo de texto; si no, null (el médico lo cambia a mano). Reemplaza la primera aparición.
 */
export function aplicarCambioIa(html: string, buscar: string, reemplazar: string): string | null {
  const b = escTexto(buscar.trim());
  if (!b) return null;
  const i = html.indexOf(b);
  if (i < 0 || html.slice(0, i).lastIndexOf('<') > html.slice(0, i).lastIndexOf('>')) return null;
  return html.slice(0, i) + escTexto(reemplazar.trim()) + html.slice(i + b.length);
}

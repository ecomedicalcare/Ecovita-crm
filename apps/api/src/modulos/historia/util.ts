import { CLAVES_SIGNOS, SIGNOS, imc, type Signos } from '@ecovita/shared';

/** Limpieza de entradas (hc_txt, hc_num, hc_fecha…) y signos vitales (hc_signos_limpiar) de Historia clínica. */
export const txt = (v: unknown, max = 0): string | null => {
  if (v === null || v === undefined || typeof v === 'object') return null;
  const s = String(v).replace(/\0/g, '').trim();
  if (!s) return null;
  return max > 0 ? [...s].slice(0, max).join('') : s;
};
export function numero(v: unknown, dec = false): number | null {
  if (v === null || v === undefined || v === '' || typeof v === 'object') return null;
  const s = String(v).trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return dec ? Math.round(Number(s) * 10) / 10 : Math.round(Number(s));
}
export function fecha(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : null;
}
/** Fecha y hora local de Santo Domingo 'AAAA-MM-DD HH:MM:SS' (o null). Una fecha sola toma la hora actual. */
export function fechaHora(v: unknown): string | null {
  const s = String(v ?? '').trim().replace('T', ' ');
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s)) return s.length === 16 ? `${s}:00` : s;
  return fecha(s) ? `${s} ${ahoraRd().slice(11)}` : null;
}
export const ahoraRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 19).replace('T', ' ');
export const hoyRd = () => ahoraRd().slice(0, 10);
export const bool = (v: unknown) => [1, '1', true, 'true', 'on', 'si', 'sí'].includes(v as never);
export const fechaSql = (col: string) => `to_char(${col}, 'YYYY-MM-DD HH24:MI:SS')`;

/** «34 años» · «1 año y 3 m» · «8 meses» · «12 días» (hc_edad_txt). */
export function edadTxt(fn: string | null | undefined): string {
  if (!fn || !fecha(String(fn).slice(0, 10))) return '';
  const n = new Date(`${String(fn).slice(0, 10)}T00:00:00Z`);
  const h = new Date(`${hoyRd()}T00:00:00Z`);
  let y = h.getUTCFullYear() - n.getUTCFullYear();
  let m = h.getUTCMonth() - n.getUTCMonth();
  let d = h.getUTCDate() - n.getUTCDate();
  if (d < 0) { m--; d += new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth(), 0)).getUTCDate(); }
  if (m < 0) { y--; m += 12; }
  if (y < 0) return '';
  if (y >= 2) return `${y} años`;
  if (y === 1) return `1 año${m ? ` y ${m} m` : ''}`;
  if (m >= 1) return `${m} mes${m > 1 ? 'es' : ''}`;
  return `${d} día${d === 1 ? '' : 's'}`;
}
export const edadN = (fn: string | null | undefined) => {
  const t = edadTxt(fn);
  return t ? (/(\d+) año/.exec(t) ? Number(/(\d+) año/.exec(t)![1]) : 0) : null;
};

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const MAPA_VIAS: Record<string, string> = {
  vo: 'oral', oral: 'oral', iv: 'intravenosa', ev: 'intravenosa', intravenosa: 'intravenosa', im: 'intramuscular', intramuscular: 'intramuscular',
  sc: 'subcutanea', subcutanea: 'subcutanea', topica: 'topica', cutanea: 'topica', oftalmica: 'topica', otica: 'topica', nasal: 'inhalatoria',
  inhalatoria: 'inhalatoria', inhalada: 'inhalatoria', sublingual: 'sublingual', sl: 'sublingual',
};
export const viaNorm = (v: unknown) => MAPA_VIAS[norm(String(v ?? '').trim())] ?? 'otra';

/** Signos recibidos → limpios; fuera del rango aceptado no se guardan (y se avisa). Libras → kg. IMC calculado aquí. */
export function signosLimpiar(entrada: Record<string, unknown>, avisos: string[]): Signos {
  const out = { imc: null } as Signos;
  for (const k of CLAVES_SIGNOS) {
    const [l, u, min, max, , , dec] = SIGNOS[k];
    const v = numero(entrada[k], dec > 0);
    if (v === null) { out[k] = null; continue; }
    if (v < min || v > max) { avisos.push(`${l} fuera de rango (${v} ${u}): no se guardó.`); out[k] = null; continue; }
    out[k] = v;
  }
  if (entrada.peso_lb && out.peso === null) {
    const lb = numero(entrada.peso_lb, true);
    if (lb && lb > 1 && lb < 900) out.peso = Math.round(lb * 0.45359237 * 10) / 10;
  }
  out.imc = imc(out.peso, out.talla);
  return out;
}
export const signosVacios = (s: Record<string, unknown> | null | undefined) => !s || CLAVES_SIGNOS.every((k) => s[k] === null || s[k] === undefined || s[k] === '');
export const noAplica = (v: unknown): string[] => {
  const a = typeof v === 'string' ? json<unknown>(v, []) : v;
  return Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : [];
};
export const json = <T>(v: unknown, def: T): T => {
  if (v === null || v === undefined || v === '') return def;
  if (typeof v === 'object') return v as T;
  try { return (JSON.parse(String(v)) as T) ?? def; } catch { return def; }
};

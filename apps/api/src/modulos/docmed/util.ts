import type { SignosDoc, VigenciaDoc } from '@ecovita/shared';

/** Formatos y reglas de texto de los documentos (im_lineas, im_resumen, im_fmt_*, im_vigencia, im_clasificar). */
export type Linea = { t: 'h' | 'li' | 'p'; v: string };
const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

export function lineas(cuerpo: string): Linea[] {
  const out: Linea[] = [];
  for (const crudo of cuerpo.trim().split(/\r?\n/)) {
    const ln = crudo.trim();
    if (!ln) continue;
    const m = ln.match(/^[-*•·▪►]\s*(.+)$/) ?? ln.match(/^\d+[.)]\s+(.+)$/);
    if (m) { out.push({ t: 'li', v: m[1]! }); continue; }
    const s = sinAcentos(ln);
    if (ln.endsWith(':') && ln.length <= 70 && s.toUpperCase() === s) { out.push({ t: 'h', v: ln.replace(/:+$/, '') }); continue; }
    out.push({ t: 'p', v: ln });
  }
  return out;
}

export function resumen(cuerpo: string, meds: string[] = [], max = 110) {
  const txt = meds.length ? meds.join(' · ') : lineas(cuerpo).filter((l) => l.t !== 'h').map((l) => l.v).join(' · ');
  return txt.length > max ? `${txt.slice(0, max - 1)}…` : txt;
}

export function fmtCedula(c: unknown) {
  const d = String(c ?? '').replace(/\D/g, '');
  return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}` : String(c ?? '');
}
export function fmtTel(t: unknown) {
  const d = String(t ?? '').replace(/\D/g, '');
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 11 && d[0] === '1') return `+1 ${d.slice(1, 4)}-${d.slice(4, 7)}-${d.slice(7)}`;
  return String(t ?? '');
}
const MESES = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fechaLarga = (f: string) => `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7))]} de ${f.slice(0, 4)}`;
export const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
export const sumar = (f: string, n: number) => { const d = new Date(`${f}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function vigencia(r: { dias_vigencia?: unknown; fecha_emision?: unknown; fecha_vencimiento?: unknown; estado?: unknown }, porDefecto: number): VigenciaDoc {
  const dias = Number(r.dias_vigencia) > 0 ? Number(r.dias_vigencia) : porDefecto;
  const emi = String(r.fecha_emision ?? '').slice(0, 10) || hoyRd();
  const vence = String(r.fecha_vencimiento ?? '').slice(0, 10) || sumar(emi, dias);
  const restantes = Math.floor((Date.parse(vence) - Date.parse(hoyRd())) / 864e5);
  const pct = dias > 0 ? Math.max(0, Math.min(100, Math.round((restantes / dias) * 100))) : 0;
  const estado = r.estado === 'anulada' ? 'anulada' : restantes < 0 ? 'vencida' : restantes <= 5 ? 'pronto' : 'vigente';
  return { dias, vence, restantes, pct, estado };
}

/** Tipo de un documento viejo sin tipo (antes todo era texto libre + receta opcional). */
export function clasificar(cuerpo: string, nMeds: number): string {
  const c = cuerpo.trim();
  if (!c && nMeds > 0) return 'receta';
  if (nMeds > 0) return 'general';
  const n = sinAcentos(c).toUpperCase();
  const marcas: Record<string, string> = { laboratorio: 'PRUEBAS DE LABORATORIO', imagen: 'ESTUDIOS DE IMAGEN', interconsulta: 'INTERCONSULTA', reposo: 'INDICACION DE REPOSO', dieta: 'INDICACIONES DIETETICAS' };
  const h = Object.keys(marcas).filter((k) => n.includes(marcas[k]!));
  return h.length === 1 && n.startsWith(marcas[h[0]!]!) ? h[0]! : 'general';
}

export const txt = (v: unknown, max = 255) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim().slice(0, max);

export function signosLimpiar(raw: unknown): string | null {
  const r = (typeof raw === 'string' ? (() => { try { return JSON.parse(raw); } catch { return null; } })() : raw) as Record<string, unknown> | null;
  if (!r || typeof r !== 'object') return null;
  const out: SignosDoc = {};
  for (const [k, len] of Object.entries({ peso: 12, talla: 12, ta: 12, fc: 8, fr: 8, temp: 8, spo2: 8 })) { const v = txt(r[k], len); if (v) (out as Record<string, string>)[k] = v; }
  if (out.peso) out.peso_u = r.peso_u === 'kg' ? 'kg' : 'lb';
  return Object.keys(out).length ? JSON.stringify(out) : null;
}
export const signosLeer = (s: unknown): SignosDoc | null => { try { return s ? (JSON.parse(String(s)) as SignosDoc) : null; } catch { return null; } };

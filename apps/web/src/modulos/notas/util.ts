import { CLAVES_VITALES, VITALES, evaluarVital, peorTa, type EstadoNota, type EstadoVital, type EvolNota, type NotaFila, type VitalesValores } from '@ecovita/shared';
import type { Tono } from '@/components/ecognia/tonos';

/** Catálogos de Notas de evolución: pestañas, y texto, tono e ícono de cada estado y evolución (los mismos de Evaluación). */
export const PESTANAS = [
  { valor: 'todas', etiqueta: 'Todas', icono: 'layers' },
  { valor: 'borrador', etiqueta: 'Borradores', icono: 'file-pen-line' },
  { valor: 'finalizado', etiqueta: 'Firmadas', icono: 'file-check-2' },
  { valor: 'anulado', etiqueta: 'Anuladas', icono: 'ban' },
] as const;
export const ESTADO: Record<EstadoNota, [string, Tono, string]> = {
  borrador: ['Borrador', 'aviso', 'hourglass'], finalizado: ['Firmada', 'ok', 'circle-check'], anulado: ['Anulada', 'neutro', 'ban'],
};
export const EVOL: Record<EvolNota, [string, Tono, string]> = {
  mejora: ['Mejora', 'ok', 'trending-up'], estable: ['Estable', 'info', 'minus'], empeora: ['Empeora', 'peligro', 'trending-down'],
};
export const TONO_VITAL: Record<EstadoVital, Tono> = { ok: 'ok', aviso: 'aviso', alto: 'peligro', bajo: 'info', critico: 'peligro' };
/** Color de un tono para lo que se pinta con una variable (franja de la fila, barras). */
export const COLOR_TONO: Record<Tono, string> = { ok: 'var(--ck-ok)', aviso: 'var(--ck-warn)', peligro: 'var(--ck-danger)', info: 'var(--ck-info)', neutro: 'var(--ck-muted)' };

export const doctor = (m: { nombre: string; sexo: string }) => `${m.sexo === 'F' ? 'Dra.' : 'Dr.'} ${m.nombre}`;
export const sexoTxt = (s: string) => (s === 'F' ? 'Femenino' : s === 'M' ? 'Masculino' : '');
export const adendasTxt = (n: number) => `${n} adenda${n === 1 ? '' : 's'}`;

/** Los signos que salen en la lista, con su tono: [nombre corto, valor, tono, lectura]. */
export function signosFila(v: NotaFila['vitales']): [string, string, Tono, string][] {
  const out: [string, string, Tono, string][] = [];
  const poner = (k: string, val: string, r: { estado: EstadoVital; texto: string } | null | undefined) => out.push([k, val, TONO_VITAL[r?.estado ?? 'ok'], r?.texto ?? '']);
  if (v.ta) poner('TA', v.ta, peorTa(v.ta_s, v.ta_d));
  if (v.fc != null) poner('FC', String(v.fc), evaluarVital('fc', v.fc));
  if (v.spo2 != null) poner('SpO₂', `${v.spo2}%`, evaluarVital('spo2', v.spo2));
  if (v.temperatura != null) poner('T', `${v.temperatura}°`, evaluarVital('temperatura', v.temperatura));
  return out;
}

/** Signos para leer completos; la presión, junta en una sola cifra. */
export interface SignoLeido { clave: string; etiqueta: string; valor: string; unidad: string; tono: Tono; texto: string }
export function signosLeidos(v: VitalesValores): SignoLeido[] {
  const s = v.ta_sistolica, d = v.ta_diastolica, out: SignoLeido[] = [];
  if (s != null || d != null) {
    const r = peorTa(s ?? null, d ?? null);
    out.push({ clave: 'ta', etiqueta: 'Presión arterial', valor: `${s ?? '?'}/${d ?? '?'}`, unidad: 'mmHg', tono: r ? TONO_VITAL[r.estado] : 'neutro', texto: r?.texto ?? '' });
  }
  for (const k of CLAVES_VITALES) {
    if (k === 'ta_sistolica' || k === 'ta_diastolica' || v[k] == null) continue;
    const r = evaluarVital(k, v[k]);
    out.push({ clave: k, etiqueta: VITALES[k].label, valor: String(v[k]), unidad: VITALES[k].unit, tono: r ? TONO_VITAL[r.estado] : 'neutro', texto: r?.texto ?? '' });
  }
  return out;
}

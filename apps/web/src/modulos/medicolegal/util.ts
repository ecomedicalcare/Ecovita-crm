import type { EstadoDl } from '@ecovita/shared';

/** Catálogos y formatos de la bandeja (documentos_legales.js): estados, eventos, fechas, duración de lectura. */
export const EST: Record<EstadoDl, { t: string; ico: string; c: 'pend' | 'ok' | 'rev' | 'anu' }> = {
  pendiente: { t: 'Por firmar', ico: 'hourglass', c: 'pend' },
  firmado: { t: 'Firmado', ico: 'circle-check', c: 'ok' },
  revocado: { t: 'Revocado', ico: 'undo-2', c: 'rev' },
  anulado: { t: 'Anulado', ico: 'ban', c: 'anu' },
};
export const PESTANAS = [
  { valor: 'todos', etiqueta: 'Todos', icono: 'layers', color: '#4f46e5' },
  { valor: 'pendiente', etiqueta: 'Por firmar', icono: 'hourglass', color: '#d97706' },
  { valor: 'firmado', etiqueta: 'Firmados', icono: 'circle-check', color: '#059669' },
  { valor: 'revocado', etiqueta: 'Revocados', icono: 'undo-2', color: '#7c3aed' },
  { valor: 'anulado', etiqueta: 'Anulados', icono: 'ban', color: '#dc2626' },
];
export const EVT: Record<string, [string, string]> = {
  creado: ['file-signature', 'Documento creado'], entregado: ['tablet', 'Entregado al paciente'], devuelto: ['rotate-ccw', 'Devuelto sin firmar'],
  lectura: ['book-open', 'Lectura completa'], firmado: ['pen-line', 'Firmado'], pdf: ['fingerprint', 'Huella sellada · PDF'],
  regenerado: ['refresh-cw', 'PDF regenerado'], correo: ['mail', 'Enviado por correo'], revocado: ['undo-2', 'Consentimiento revocado'],
  anulado: ['ban', 'Anulado'], papelera: ['trash-2', 'Enviado a la papelera'], impreso: ['printer', 'Impreso'],
};
export const ACENTO = '#4f46e5';
const dos = (n: number) => String(n).padStart(2, '0');
/** 'AAAA-MM-DD HH:MM:SS' (hora local de la clínica) → dd/mm/aaaa */
export const dmy = (f: string | null | undefined) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '—');
export const hora = (f: string | null | undefined) => { if (!f || f.length < 16) return ''; const h = Number(f.slice(11, 13)); return `${h % 12 || 12}:${f.slice(14, 16)} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
export const horaAP = (f: string) => { const h = Number(f.slice(11, 13)); return `${dos(h % 12 || 12)}:${f.slice(14, 16)} ${h < 12 ? 'am' : 'pm'}`; };
/** Segundos → «3:20» o «45 s» */
export const fDur = (seg: number | null | undefined) => { const n = Number(seg || 0); if (!n) return '—'; const m = Math.floor(n / 60), s = n % 60; return m ? `${m}:${dos(s)}` : `${s} s`; };
export const durLarga = (seg: number) => `${Math.floor(seg / 60) ? `${Math.floor(seg / 60)} min ` : ''}${seg % 60} s`;
/** Fecha local de la clínica (texto) → Date */
export const aFecha = (f: string) => new Date(`${f.replace(' ', 'T').slice(0, 19)}`);
export function hace(f: string | null) {
  if (!f) return '';
  const min = Math.round((Date.now() - aFecha(f).getTime()) / 60000);
  if (min < 1) return 'ahora'; if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60); if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24); return d < 30 ? `hace ${d} día${d === 1 ? '' : 's'}` : `hace ${Math.round(d / 30)} mes${Math.round(d / 30) === 1 ? '' : 'es'}`;
}
export const tit = (sexo: string) => (sexo === 'F' ? 'Dra.' : 'Dr.');
export const iniciales = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? '').join('').toUpperCase() || '?';
export const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

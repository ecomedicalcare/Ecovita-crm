import type { ClasifEval, EstadoEval, OpcionesEval } from '@ecovita/shared';

/** Catálogos de evaluacion_medica.js: pestañas, estados, clasificación clínica y la vigencia del anillo. */
export const PESTANAS = [
  { valor: 'todas', etiqueta: 'Todas', icono: 'layers', color: '#2563eb' },
  { valor: 'solicitada', etiqueta: 'Solicitadas', icono: 'calendar-plus', color: '#0891b2' },
  { valor: 'borrador', etiqueta: 'Borradores', icono: 'file-pen-line', color: '#d97706' },
  { valor: 'finalizado', etiqueta: 'Finalizadas', icono: 'file-check-2', color: '#059669' },
  { valor: 'por_vencer', etiqueta: 'Por vencer', icono: 'calendar-clock', color: '#ea580c' },
  { valor: 'vencida', etiqueta: 'Vencidas', icono: 'calendar-x-2', color: '#dc2626' },
  { valor: 'anulado', etiqueta: 'Anuladas', icono: 'ban', color: '#64748b' },
] as const;
export const ESTADO: Record<EstadoEval, [string, 'ok' | 'warn' | 'danger' | 'info', string]> = {
  solicitada: ['Solicitada', 'info', 'calendar-plus'], finalizado: ['Finalizada', 'ok', 'circle-check'], borrador: ['Borrador', 'warn', 'hourglass'], anulado: ['Anulada', 'danger', 'ban'],
};
/** Mismas 4 categorías y colores que el Reporte de Salud. */
export const CLASIF: Record<ClasifEval, [string, 'ok' | 'danger' | 'info' | 'warn', string]> = {
  sano: ['Sano', 'ok', 'check'], enfermo_sin_tratamiento: ['Enfermo', 'danger', 'triangle-alert'], tratado: ['Tratado', 'info', 'pill'], referido: ['Referido', 'warn', 'stethoscope'],
};
export const EVOL: Record<string, [string, 'ok' | 'info' | 'danger', string]> = { mejora: ['Mejora', 'ok', 'trending-up'], estable: ['Estable', 'info', 'minus'], empeora: ['Empeora', 'danger', 'trending-down'] };
export const NOTA_EST: Record<string, [string, 'ok' | 'warn' | 'danger']> = {
  finalizada: ['Finalizada', 'ok'], finalizado: ['Finalizada', 'ok'], borrador: ['Borrador', 'warn'], anulada: ['Anulada', 'danger'], anulado: ['Anulada', 'danger'],
};
export const POR_VENCER = 15;

/** Cédula con guiones (11 dígitos); pasaporte tal cual. */
export const cedula = (c: string) => { const d = c.replace(/\D/g, ''); return /^[\d-]+$/.test(c.trim()) && d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}` : c.trim(); };
export const documento = (p: { cedula: string; pasaporte: string }) => cedula(p.cedula) || (p.pasaporte ? `Pasaporte ${p.pasaporte}` : '');
export const nombre = (p: { nombre: string; apellido: string }) => `${p.nombre} ${p.apellido}`.trim() || 'Paciente';
export const drTxt = (n: string | null, sx: string | null) => (n ? `${sx === 'F' ? 'Dra.' : 'Dr.'} ${n}` : '');
export const colorSexo = (sx: string) => (sx.toUpperCase() === 'F' ? '#db2777' : sx.toUpperCase() === 'M' ? '#2563eb' : '#64748b');

/** Color del punto de la línea de tiempo: finalizada vigente, vencida, borrador o anulada. */
export const colorEval = (e: { estado: EstadoEval; dias_restantes: number | null }) =>
  e.estado === 'finalizado' ? (e.dias_restantes !== null && e.dias_restantes < 0 ? '#dc2626' : '#059669') : e.estado === 'borrador' ? '#d97706' : e.estado === 'solicitada' ? '#0891b2' : '#64748b';

/** Tiempo entre dos fechas como lo dice el CRM («3 meses», «el mismo día»). */
export function lapso(a: string, b: string) {
  const d = Math.abs(new Date(b.replace(' ', 'T')).getTime() - new Date(a.replace(' ', 'T')).getTime()) / 864e5;
  if (d < 1) return 'el mismo día';
  if (d < 45) { const n = Math.round(d); return `${n} día${n === 1 ? '' : 's'}`; }
  if (d < 540) { const n = Math.round(d / 30.4); return `${n} mes${n === 1 ? '' : 'es'}`; }
  return `${(d / 365.25).toFixed(1).replace('.0', '')} años`;
}
export const mesAnio = (s: string) => { const d = new Date(s.replace(' ', 'T')); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-DO', { month: 'short', year: 'numeric' }); };

/** Consentimiento: el firmado se abre; si no hay, se firma uno nuevo desde la evaluación. */
export function urlConsentimiento(e: { id: number; doc_id: number | null }, pid: number, op: OpcionesEval) {
  if (e.doc_id) return op.perm.legales ? `/medico-legales/${e.doc_id}` : null;
  if (!op.perm.crearLegal) return null;
  return op.plantillaConsentimiento ? `/medico-legales/firmar?paciente=${pid}&eval=${e.id}&plantilla=${op.plantillaConsentimiento}` : `/medico-legales?nuevo=1&patient_id=${pid}`;
}

/** «Editar» solo donde de verdad se edita: la firmada se corrige con «Reabrir para corregir» (Carlos, 24-dic-2026). */
export const seEdita = (estado: string) => estado !== 'finalizado' && estado !== 'anulado';

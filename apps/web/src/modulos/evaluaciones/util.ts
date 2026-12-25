import type { ClasifEval, EstadoEval, OpcionesEval } from '@ecovita/shared';
import type { Tono } from '@/components/ecognia/tonos';

/** Catálogos de Evaluación médica: pestañas, estados, clasificación clínica y la vigencia del anillo. */
export const PESTANAS = [
  { valor: 'todas', etiqueta: 'Todas', icono: 'layers' },
  { valor: 'solicitada', etiqueta: 'Solicitadas', icono: 'calendar-plus' },
  { valor: 'borrador', etiqueta: 'Borradores', icono: 'file-pen-line' },
  { valor: 'finalizado', etiqueta: 'Finalizadas', icono: 'file-check-2' },
  { valor: 'por_vencer', etiqueta: 'Por vencer', icono: 'calendar-clock' },
  { valor: 'vencida', etiqueta: 'Vencidas', icono: 'calendar-x-2' },
  { valor: 'anulado', etiqueta: 'Anuladas', icono: 'ban' },
] as const;
/** Cada catálogo: texto, tono de la insignia e ícono. */
export const ESTADO: Record<EstadoEval, [string, Tono, string]> = {
  solicitada: ['Solicitada', 'info', 'calendar-plus'], finalizado: ['Finalizada', 'ok', 'circle-check'], borrador: ['Borrador', 'aviso', 'hourglass'], anulado: ['Anulada', 'neutro', 'ban'],
};
/** Mismas 4 categorías y colores que el Reporte de Salud. */
export const CLASIF: Record<ClasifEval, [string, Tono, string]> = {
  sano: ['Sano', 'ok', 'check'], enfermo_sin_tratamiento: ['Enfermo', 'peligro', 'triangle-alert'], tratado: ['Tratado', 'info', 'pill'], referido: ['Referido', 'aviso', 'stethoscope'],
};
export const EVOL: Record<string, [string, Tono, string]> = { mejora: ['Mejora', 'ok', 'trending-up'], estable: ['Estable', 'info', 'minus'], empeora: ['Empeora', 'peligro', 'trending-down'] };
export const NOTA_EST: Record<string, [string, Tono]> = {
  finalizada: ['Finalizada', 'ok'], finalizado: ['Finalizada', 'ok'], borrador: ['Borrador', 'aviso'], anulada: ['Anulada', 'neutro'], anulado: ['Anulada', 'neutro'],
};
/** Color de un tono para lo que se pinta con una variable (franja de la fila, puntos de la línea de tiempo). */
export const COLOR_TONO: Record<Tono, string> = { ok: 'var(--ck-ok)', aviso: 'var(--ck-warn)', peligro: 'var(--ck-danger)', info: 'var(--ck-info)', neutro: 'var(--ck-muted)' };
export const POR_VENCER = 15;

/** Cédula con guiones (11 dígitos); pasaporte tal cual. */
export const cedula = (c: string) => { const d = c.replace(/\D/g, ''); return /^[\d-]+$/.test(c.trim()) && d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}` : c.trim(); };
export const documento = (p: { cedula: string; pasaporte: string }) => cedula(p.cedula) || (p.pasaporte ? `Pasaporte ${p.pasaporte}` : '');
export const nombre = (p: { nombre: string; apellido: string }) => `${p.nombre} ${p.apellido}`.trim() || 'Paciente';
export const drTxt = (n: string | null, sx: string | null) => (n ? `${sx === 'F' ? 'Dra.' : 'Dr.'} ${n}` : '');

/** Color de la evaluación en la línea de tiempo: el de su estado, y en rojo la finalizada que ya venció. */
export const colorEval = (e: { estado: EstadoEval; dias_restantes: number | null }) =>
  COLOR_TONO[e.estado === 'finalizado' && e.dias_restantes !== null && e.dias_restantes < 0 ? 'peligro' : ESTADO[e.estado]?.[1] ?? 'neutro'];

/** Tiempo entre dos fechas como lo dice el CRM («3 meses», «el mismo día»). */
export function lapso(a: string, b: string) {
  // Días de calendario: de ayer por la noche a hoy por la mañana es «1 día», no «el mismo día»
  const dia = (x: string) => Date.parse(`${x.slice(0, 10)}T00:00:00Z`);
  const d = Math.abs(dia(b) - dia(a)) / 864e5;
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

/** Correos separados por coma, punto y coma o espacio: hay entre 1 y `max`, y todos con forma de correo (la misma regla de la API). */
export function correosOk(texto: string, max: number): boolean {
  const l = texto.split(/[,;\s]+/).filter(Boolean);
  return l.length > 0 && l.length <= max && l.every((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
}

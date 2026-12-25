import { esDeConsulta, type EstadoCert, type TipoCert } from '@ecovita/shared';

/** Catálogos de certificados.php: tipos (color e ícono), estados efectivos, idiomas y formatos de fecha. */
export const TIPOS: Record<TipoCert, { lbl: string; corto: string; ico: string; color: string }> = {
  escolar: { lbl: 'Certificado Escolar', corto: 'Escolar', ico: 'backpack', color: '#2563eb' },
  academico: { lbl: 'Certificado Académico', corto: 'Académico', ico: 'graduation-cap', color: '#7c3aed' },
  laboral: { lbl: 'Certificado Laboral', corto: 'Laboral', ico: 'briefcase', color: '#0f766e' },
  viaje: { lbl: 'Certificado de Viaje', corto: 'Viaje', ico: 'plane', color: '#0284c7' },
  aptitud_fisica: { lbl: 'Certificado de Aptitud Física', corto: 'Aptitud Física', ico: 'activity', color: '#ea580c' },
  buena_salud: { lbl: 'Certificado de Buena Salud', corto: 'Buena Salud', ico: 'heart-pulse', color: '#16a34a' },
  licencia: { lbl: 'Licencia médica', corto: 'Licencia médica', ico: 'bed', color: '#be185d' },
  asistencia: { lbl: 'Constancia de asistencia', corto: 'Asistencia', ico: 'calendar-check', color: '#4f46e5' },
};
export const LISTA_TIPOS = Object.keys(TIPOS) as TipoCert[];
/** Los que se emiten desde este módulo: la licencia y la constancia salen solo de la consulta (con-4). */
export const LISTA_EMITIR = LISTA_TIPOS.filter((t) => !esDeConsulta(t));
export const ESTADOS: Record<EstadoCert, { lbl: string; ico: string; tono: 'ok' | 'warn' | 'danger' }> = {
  borrador: { lbl: 'Borrador', ico: 'file-pen-line', tono: 'warn' },
  activo: { lbl: 'Activo', ico: 'circle-check', tono: 'ok' },
  por_vencer: { lbl: 'Por vencer', ico: 'clock', tono: 'warn' },
  vencido: { lbl: 'Vencido', ico: 'timer-off', tono: 'danger' },
  anulado: { lbl: 'Anulado', ico: 'ban', tono: 'danger' },
};
export const PESTANAS = [
  { valor: 'todos', etiqueta: 'Todos', icono: 'layers', color: '#0284c7' },
  { valor: 'borrador', etiqueta: 'Borradores', icono: 'file-pen-line', color: '#d97706' },
  { valor: 'activo', etiqueta: 'Activos', icono: 'circle-check', color: '#059669' },
  { valor: 'por_vencer', etiqueta: 'Por vencer', icono: 'clock', color: '#d97706' },
  { valor: 'vencido', etiqueta: 'Vencidos', icono: 'timer-off', color: '#dc2626' },
  { valor: 'anulado', etiqueta: 'Anulados', icono: 'ban', color: '#64748b' },
];
export const ACENTO = '#0284c7';
export const DIAS_POR_VENCER = 15;

const dos = (n: number) => String(n).padStart(2, '0');
/** 'YYYY-MM-DD[ HH:MM]' → dd/mm/aaaa (sin desfase de zona). */
export const dmy = (f: string | null | undefined) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '');
/** Hora en 12 h como date('h:i A'). */
export const hora12 = (f: string | null | undefined) => {
  if (!f || f.length < 16) return '';
  const h = Number(f.slice(11, 13)), m = f.slice(14, 16);
  return `${dos(h % 12 || 12)}:${m} ${h < 12 ? 'AM' : 'PM'}`;
};
export const dmyHm = (f: string | null | undefined) => (f ? `${dmy(f)} ${hora12(f)}`.trim() : '');
export const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const cedulaRD = (doc: string | null | undefined) => { const s = String(doc ?? ''), d = s.replace(/\D/g, ''); return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}` : s; };
export const dr = (sexo: string | null | undefined) => (sexo === 'F' ? 'Dra.' : 'Dr.');
/** Nombre de archivo sin tildes (Nombre_Apellido). */
export const nombreArchivo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
export const iniciales = (n: string, a: string) => `${[...n.trim()][0] ?? ''}${[...a.trim()][0] ?? ''}`.toUpperCase();
/** Texto de vigencia del anillo (lista y detalle). */
export const textoVig = (d: number) => (d < 0 ? 'Venció' : d === 0 ? 'Vence hoy' : `${d} día${d === 1 ? '' : 's'}`);
export const pctVig = (d: number, total: number | null) => (d < 0 ? 100 : Math.max(0, Math.min(100, Math.round((d / Math.max(1, total || 1)) * 100))));

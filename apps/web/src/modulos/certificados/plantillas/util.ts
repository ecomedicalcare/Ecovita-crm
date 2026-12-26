import type { IdiomaCert, TipoCert } from '@ecovita/shared';
import { DEFAULTS_ADMIN } from './defaults';

/** Marcadores y HTML seguro de la página de Plantillas. */
export interface FilaPla { tipo: TipoCert; idioma: IdiomaCert; contenido: string; fecha: string }
export const MARCADORES: [string, string, boolean][] = [
  ['[NOMBRE]', 'Nombre y apellido completo del paciente', true],
  ['[ARTÍCULO]', 'el / la — según el sexo del paciente', true],
  ['[TRATAMIENTO]', 'el señor / la señora / el niño / la niña / el o la adolescente / la infante — según sexo y edad del paciente', true],
  ['[N]', 'o / a — letra de género, ej. apt[N] resulta en apto o apta', true],
  ['[FECHA_INICIO]', 'Fecha de inicio — el médico la escribe a mano al emitir', false],
  ['[FECHA_FIN]', 'Fecha de fin — el médico la escribe a mano al emitir', false],
  ['[DIAGNÓSTICO]', 'Diagnóstico — el médico lo escribe a mano al emitir', false],
  ['[REPOSO_DIAS]', 'Días de reposo — el médico los escribe a mano al emitir', false],
  ['[HORA_LLEGADA]', 'Hora de llegada — sale de la Agenda (constancia de asistencia)', false],
  ['[HORA_SALIDA]', 'Hora de salida — la pone el médico (constancia de asistencia)', false],
  ['[MOTIVO]', 'Motivo de la visita — lo escribe el médico (constancia de asistencia)', false],
];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
/** Escapa todo y deja pasar solo <strong> <em> <u> <b> <i> <br>; resalta los marcadores. */
export const htmlSeguro = (t: string) => esc(t).replace(/&lt;(\/?)(strong|em|u|b|i)&gt;/gi, '<$1$2>').replace(/&lt;br\s*\/?&gt;/gi, '<br>')
  .replace(/\[([A-ZÁÉÍÓÚÑ_]+)\]/g, '<mark class="rounded-xs bg-info/15 px-1 font-mono text-xs font-bold text-info-texto">[$1]</mark>');
export const textoActual = (filas: FilaPla[], tipo: TipoCert, idioma: IdiomaCert) => {
  const c = filas.find((f) => f.tipo === tipo && f.idioma === idioma)?.contenido;
  return c && c.trim().length > 5 ? c : (DEFAULTS_ADMIN[idioma] ?? DEFAULTS_ADMIN.en!)[tipo];
};
export const esDefault = (filas: FilaPla[], tipo: TipoCert, idioma: IdiomaCert) => {
  const f = filas.find((x) => x.tipo === tipo && x.idioma === idioma);
  const d = DEFAULTS_ADMIN[idioma];
  if (!d) return false; // idiomas creados: su plantilla es la traducida al crearlos
  return !f || f.contenido.trim() === d[tipo].trim();
};

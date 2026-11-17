import type { PdfDl } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Plantillas de documentos legales: lista (con la clínica para la vista previa) y una plantilla completa. */
export interface PlDl { id: number; nombre: string; slug: string; activo: boolean; orden: number; lectura: boolean; claves: string; descripcion: string; puntos: string[]; docs: number }
export interface CfgPl { clinica: PdfDl['clinica']; testigo: string }
export interface PlCompleta { id: number; nombre: string; slug: string; descripcion: string; claves: string; lectura: boolean; orden: number; html: string; puntos: string[] }
export const CLAVE_PL = '/api/medico-legales/plantillas';
export const listaPl = () => api<{ cfg: CfgPl; plantillas: PlDl[] }>(CLAVE_PL, { cache: 'no-store' });
export const unaPl = (id: number) => api<PlCompleta>(`/api/medico-legales/plantilla?id=${id}`, { cache: 'no-store' });
export const DEFAULT_HTML = `<h3>1. Identificación del Paciente</h3>
<p>Nombre completo: {{nombre}} · Cédula: {{cedula}} · Edad/Sexo: {{edad}} años — {{sexo}}</p>
<h3>2. Descripción</h3>
<p>Escribe aquí el contenido de esta sección…</p>
<h3>3. Declaración del Paciente</h3>
<p>He tenido la oportunidad de realizar preguntas, las cuales han sido respondidas a mi satisfacción.</p>`;
export const TAGS: [string, string][] = [['{{nombre}}', 'Nombre paciente'], ['{{cedula}}', 'Cédula / Pasaporte'], ['{{edad}}', 'Edad'], ['{{sexo}}', 'Sexo'],
  ['{{el_la}}', 'el/la (según género)'], ['{{El_La}}', 'El/La (inicio de frase)'], ['{{o_a}}', 'o/a (sufijo: informad{{o_a}})'], ['{{fecha}}', 'Fecha actual'], ['{{hora}}', 'Hora actual'],
  ['{{medico}}', 'Médico que realiza el procedimiento'], ['{{procedimiento}}', 'Procedimiento a realizar'], ['{{director}}', 'Director médico'], ['{{clinica}}', 'Nombre de la clínica']];
const RE_NUM = /^\s*\d+\s*[.)]/;
/** Barra «|» solo en los títulos numerados. */
export function marcarTitulos(html: string) {
  const t = document.createElement('template'); t.innerHTML = html || '';
  t.content.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h) => h.classList.toggle('doc-num', RE_NUM.test((h.textContent || '').replace(/ /g, ' '))));
  return t.innerHTML;
}
export const slugDe = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, '').trim().replace(/\s+/g, '_');

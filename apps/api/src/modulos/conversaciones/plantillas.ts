import type { PlantillaChat, PlantillasChat } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { negocioDe } from './ajustes';
import { pedirPlantillas, type PlantillaMeta } from './meta';

/**
 * Ronda 3 · Las plantillas aprobadas en Meta: lo único que se puede mandar por WhatsApp pasadas las 24 horas. Se crean y se
 * aprueban en Meta; aquí solo se leen. Las que llevan foto, video o un enlace que cambia no se ofrecen.
 */
const HUECO = /\{\{\s*(\w+)\s*\}\}/g, huecos = (t: string) => [...new Set([...t.matchAll(HUECO)].map((m) => m[1]!))];
export function leerPlantilla(p: PlantillaMeta): PlantillaChat | null {
  const de = (t: string) => p.components?.find((c) => c.type?.toUpperCase() === t), cab = de('HEADER'), texto = de('BODY')?.text ?? '', botones = de('BUTTONS')?.buttons ?? [];
  const categoria = p.category?.toUpperCase();
  if (!p.name || !p.language || !texto || p.status?.toUpperCase() !== 'APPROVED' || (categoria !== 'UTILITY' && categoria !== 'MARKETING')) return null;
  if (cab && (cab.format?.toUpperCase() !== 'TEXT' || huecos(cab.text ?? '').length)) return null;
  if (botones.some((b) => !['QUICK_REPLY', 'PHONE_NUMBER', 'URL'].includes(b.type?.toUpperCase() ?? '') || huecos(b.url ?? '').length)) return null;
  const nombrados = p.parameter_format?.toUpperCase() === 'NAMED', campos = huecos(texto);
  return { nombre: p.name, idioma: p.language, categoria, titulo: cab?.text ?? '', texto, pie: de('FOOTER')?.text ?? '', nombrados, campos: nombrados ? campos : campos.sort((a, b) => Number(a) - Number(b)) };
}

let guardadas: { en: number; negocio: string; d: PlantillasChat } | null = null;
export async function leerPlantillas(): Promise<PlantillasChat> {
  const n = await negocioDe();
  if (!n) return { plantillas: [], falta_cuenta: true, omitidas: 0 };
  if (guardadas && guardadas.negocio === n.negocio && Date.now() - guardadas.en < 300_000) return guardadas.d;
  const r = await pedirPlantillas(n.token, n.negocio);
  if (!r.ok) throw new HttpError(502, r.error, 'meta');
  const aprobadas = r.d.filter((p) => p.status?.toUpperCase() === 'APPROVED'), plantillas = aprobadas.map(leerPlantilla).filter((p) => !!p);
  const d = { plantillas: plantillas.sort((a, b) => a.nombre.localeCompare(b.nombre)), falta_cuenta: false, omitidas: aprobadas.length - plantillas.length };
  guardadas = { en: Date.now(), negocio: n.negocio, d };
  return d;
}

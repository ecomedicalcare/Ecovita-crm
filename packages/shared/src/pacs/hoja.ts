import { campoSchema, fueraDeRango, leerCampo, llenado, textoDeCampo, type CampoPacs, type DatosCampo } from './campos.js';
import { SECCIONES_INFORME, type SeccionInforme, type TextosInforme } from './informe.js';

/**
 * inf-1 (plan-informe-pacs §A1 y §A4): la hoja única del informe y sus campos dentro del HTML. La hoja es solo de la
 * pantalla: se guarda como hasta ahora en las 4 secciones (`separarHoja` al guardar, `unirHoja` al abrir), así el PDF,
 * las versiones, el QR, la IA y las plantillas no cambian. Los títulos van como `<h2 data-seccion="…">`.
 */
const ENT: Record<string, string> = { '&quot;': '"', '&#34;': '"', '&#039;': "'", '&#39;': "'", '&lt;': '<', '&gt;': '>', '&amp;': '&' };
const desescapar = (t: string) => t.replace(/&(quot|#34|#039|#39|lt|gt|amp);/g, (e) => ENT[e] ?? e);
export const escaparHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

/** Un campo listo para el HTML (atributo y texto escapados). */
export const htmlCampo = (c: CampoPacs) => `<span data-campo="${escaparHtml(JSON.stringify(campoSchema.parse(c)))}">${escaparHtml(textoDeCampo(c))}</span>`;

const CAMPO_RE = /<span\b[^>]*?\bdata-campo="([^"]*)"[^>]*>([\s\S]*?)<\/span>/gi;
const quitarEtiquetas = (t: string) => t.replace(/<[^>]*>/g, '');

/** Los campos de un HTML, en orden (los inválidos se saltan). */
export function camposDe(html: string): CampoPacs[] {
  return [...String(html ?? '').matchAll(CAMPO_RE)].map((m) => leerCampo(desescapar(m[1] ?? ''))).filter((c): c is CampoPacs => c !== null);
}

/** Cambia cada campo con `fn`; los inválidos quedan como texto. Rehace el texto visible desde el JSON. */
export function mapearCampos(html: string, fn: (c: CampoPacs) => CampoPacs): string {
  return String(html ?? '').replace(CAMPO_RE, (_t, json: string, dentro: string) => {
    const c = leerCampo(desescapar(json));
    return c ? htmlCampo(fn(c)) : quitarEtiquetas(dentro);
  });
}

/** Al firmar (plan §A3): cada campo pasa a texto normal, así la versión firmada queda fija. */
export function aplanarCampos(html: string): string {
  return String(html ?? '').replace(CAMPO_RE, (_t, json: string, dentro: string) => {
    const c = leerCampo(desescapar(json));
    return c ? escaparHtml(textoDeCampo(c)) : quitarEtiquetas(dentro);
  });
}

/** Llena los datos del estudio (edad, lado, fecha…) con los del contexto; los que no vienen quedan como estaban. */
export const resolverDatos = (html: string, d: DatosCampo) =>
  mapearCampos(html, (c) => (c.t === 'dato' && d[c.k] !== undefined ? { ...c, v: d[c.k] ?? null } : c));

export interface ResumenCampos { total: number; llenos: number; pendientes: CampoPacs[]; obligatoriosVacios: CampoPacs[]; fueraDeRango: CampoPacs[] }

export function resumenCampos(html: string): ResumenCampos {
  const cs = camposDe(html), vacios = cs.filter((c) => !llenado(c));
  return { total: cs.length, llenos: cs.length - vacios.length, pendientes: vacios, obligatoriosVacios: vacios.filter((c) => c.ob), fueraDeRango: cs.filter(fueraDeRango) };
}

/** Resumen por sección para el índice de la hoja y el aviso antes de firmar. */
export const resumenHoja = (t: Partial<TextosInforme>) =>
  Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, resumenCampos(t[s.k] ?? '')])) as Record<SeccionInforme, ResumenCampos>;

const VACIA = /^(\s|<p>\s*(<br\s*\/?>)?\s*<\/p>)*$/i;
const limpiar = (h: string) => (VACIA.test(h) ? '' : h.trim());

/** Las 4 secciones → la hoja con sus títulos fijos. */
export const unirHoja = (t: Partial<TextosInforme>) =>
  SECCIONES_INFORME.map((s) => `<h2 data-seccion="${s.k}">${escaparHtml(s.t)}</h2>${limpiar(t[s.k] ?? '') || '<p></p>'}`).join('');

const TITULO_RE = /<h2\b[^>]*?\bdata-seccion="([a-z]+)"[^>]*>[\s\S]*?<\/h2>/gi;
const CLAVES = new Set<string>(SECCIONES_INFORME.map((s) => s.k));

/**
 * La hoja → las 4 secciones. Lo que quede antes del primer título va a la primera sección; un título repetido suma su
 * contenido al de antes; un título desconocido se toma como texto de la sección en curso (nunca se pierde lo escrito).
 */
export function separarHoja(html: string): TextosInforme {
  const out = Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, ''])) as TextosInforme;
  let actual: SeccionInforme = SECCIONES_INFORME[0].k, desde = 0;
  const h = String(html ?? '');
  for (const m of h.matchAll(TITULO_RE)) {
    out[actual] += h.slice(desde, m.index);
    if (CLAVES.has(m[1] ?? '')) actual = m[1] as SeccionInforme; else out[actual] += m[0];
    desde = (m.index ?? 0) + m[0].length;
  }
  out[actual] += h.slice(desde);
  for (const s of SECCIONES_INFORME) out[s.k] = limpiar(out[s.k]);
  return out;
}

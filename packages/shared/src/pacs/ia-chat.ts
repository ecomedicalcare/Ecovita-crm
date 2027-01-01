import { SECCIONES_INFORME, type SeccionInforme, type TextosInforme } from './informe.js';
import type { TipoMemoriaIa } from './ia-biblioteca.js';
import { textoPlanoIa } from './ia-banco.js';

/** Plan de mejoras de la IA, ronda 2 · Lo que el chat de PACS decide sin preguntarle a la IA. */
const llano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const POR_ESTUDIO: { si: RegExp; ideas: string[] }[] = [
  { si: /mamogra|mamari|\bmamas?\b/, ideas: ['¿Qué BI-RADS corresponde a estos hallazgos?', '¿Cuándo toca el próximo control de mama?'] },
  { si: /tiroid/, ideas: ['¿Qué TI-RADS corresponde a este nódulo?', '¿Este nódulo necesita punción?'] },
  { si: /carotid|vertebral.*doppler/, ideas: ['¿Qué grado de estenosis indican estas velocidades?', 'Explica la placa que describí'] },
  { si: /doppler|venos|arterial|varic|miembros? inferior/, ideas: ['¿Estas velocidades y reflujos son normales?', 'Redacta los hallazgos vaso por vaso'] },
  { si: /obstetric|embaraz|fetal|gestac|biofisic|nucal/, ideas: ['¿El crecimiento va acorde a la edad gestacional?', '¿Cuándo toca el próximo control?'] },
  { si: /pelvi|transvaginal|ginecol|ovari|utero/, ideas: ['¿Qué O-RADS corresponde a esta lesión del ovario?', 'Explica el grosor del endometrio según la edad'] },
  { si: /prostat/, ideas: ['¿El volumen de la próstata es normal para la edad?', '¿Qué significa el residuo después de orinar?'] },
  { si: /renal|rinon|urinari|vejiga/, ideas: ['¿Qué Bosniak corresponde a este quiste?', '¿Qué grado de dilatación del riñón describo?'] },
  { si: /abdom|higado|hepat|vesicula|biliar/, ideas: ['Diagnósticos diferenciales de la lesión del hígado', '¿Qué grado de hígado graso describo?'] },
  { si: /torax|pulmon/, ideas: ['¿Qué control pide este nódulo del pulmón?', 'Diagnósticos diferenciales de la opacidad'] },
  { si: /craneo|cerebr|encefal/, ideas: ['Diagnósticos diferenciales de la lesión del cerebro', '¿Hay signos de urgencia en lo que describí?'] },
  { si: /column|lumbar|cervical|dorsal/, ideas: ['Describe la hernia nivel por nivel', '¿Qué estudio adicional pedirías para la columna?'] },
  { si: /rodill|hombro|tobillo|codo|muneca|cadera|articul|muscul|partes blandas|tendon/, ideas: ['Describe la lesión del tendón con su grado', '¿Hace falta una resonancia?'] },
];
const POR_MODALIDAD: Record<string, string[]> = {
  ECO: ['Diagnósticos diferenciales de lo que describí', '¿Qué estudio adicional pedirías?'],
  RX: ['¿Qué proyección adicional ayudaría?', 'Diagnósticos diferenciales de lo que describí'],
  TAC: ['¿Hace falta repetirla con contraste?', 'Diagnósticos diferenciales de lo que describí'],
  RMN: ['¿Qué secuencia aclara este hallazgo?', 'Diagnósticos diferenciales de lo que describí'],
};
/** Cuatro ideas para empezar: una mamografía no pregunta lo mismo que un Doppler, ni un informe vacío lo mismo que uno escrito. */
export function ideasIa(e: { modalidad: string; tipo: string }, escrito: boolean): string[] {
  const t = llano(e.tipo), propias = POR_ESTUDIO.find((x) => x.si.test(t))?.ideas ?? POR_MODALIDAD[e.modalidad] ?? POR_MODALIDAD.ECO!;
  return [escrito ? 'Revisa si la impresión va con los hallazgos' : 'Redacta el informe completo', ...propias, 'Resume el caso para el paciente'];
}

const PIDE: [SeccionInforme, RegExp][] = [
  ['recomendaciones', /recomendacion|recomiend|seguimiento|control|estudio adicional|que (?:mas )?pedir/],
  ['conclusion', /impresion|conclusi|diagnostic|ti-?rads|bi-?rads|o-?rads|li-?rads|bosniak|clasifica/],
  ['tecnica', /\btecnica|transductor|protocolo|contraste/],
  ['hallazgos', /hallazgo|describe|vaso por vaso|nivel por nivel/],
];
const TRAE: [SeccionInforme, RegExp][] = [
  ['tecnica', /^(?:se realiz\w+|estudio realizado|con transductor|transductor|examen realizado|cortes)/],
  ['recomendaciones', /^(?:se (?:sugiere|recomienda)|control|correlacion|seguimiento|recomend)/],
  ['conclusion', /^(?:impresion|conclusi|(?:hallazgos|estudio|ecografia|cambios) (?:compatibles?|sugestiv|normal|dentro)|\d\. )/],
];
/** La sección donde más probablemente va una respuesta: primero lo que se pidió, después cómo empieza; si no, Hallazgos. */
export function seccionProbable(pregunta: string, html: string): SeccionInforme {
  const p = llano(pregunta), t = llano(textoPlanoIa(html)).trim();
  return PIDE.find(([, r]) => r.test(p))?.[0] ?? TRAE.find(([, r]) => r.test(t))?.[0] ?? 'hallazgos';
}

const TITULO = /(?:<(?:p|h[1-4])[^>]*>\s*)?<(strong|b)>\s*(?:\d+[.)]\s*)?(t[eé]cnica(?: empleada)?|hallazgos|impresi[oó]n(?: diagn[oó]stica)?|conclusi[oó]n(?:es)?|recomendaci[oó]n(?:es)?)\s*:?\s*<\/\1>\s*:?\s*(?:<br\s*\/?>\s*)*(<\/(?:p|h[1-4])>)?/gi;
const CUAL: [RegExp, SeccionInforme][] = [[/^t/, 'tecnica'], [/^h/, 'hallazgos'], [/^(?:i|c)/, 'conclusion'], [/^r/, 'recomendaciones']];
/** Un informe entero con sus títulos se reparte en las secciones. Con menos de dos títulos no es un informe: null. */
export function repartirIa(html: string): TextosInforme | null {
  const ms = [...html.matchAll(TITULO)];
  if (new Set(ms.map((m) => llano(m[2]!)[0])).size < 2) return null;
  const r = Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, ''])) as TextosInforme;
  ms.forEach((m, i) => {
    const cuerpo = html.slice(m.index + m[0].length, ms[i + 1]?.index ?? html.length).trim(), k = CUAL.find(([x]) => x.test(llano(m[2]!)))![1];
    // «<p><strong>Técnica:</strong> Transductor…</p>»: el título iba dentro del párrafo
    if (textoPlanoIa(cuerpo)) r[k] += m[3] || /^<(?:p|ul|ol|h[1-4])\b/i.test(cuerpo) ? cuerpo : `<p>${cuerpo}${/<\/p>/i.test(cuerpo) ? '' : '</p>'}`;
  });
  return r;
}

/** Lo que se aprende al marcar una respuesta. De un mismo `grupo` queda solo la última que se eligió. */
export interface PreferenciaIa { k: string; t: string; grupo: string; tipo: TipoMemoriaIa; texto: string }
export const PREFERENCIAS_IA: readonly PreferenciaIa[] = [
  { k: 'corta', t: 'Más corta', grupo: 'largo', tipo: 'estilo', texto: 'En el chat, responde corto y directo, sin introducción.' },
  { k: 'detalle', t: 'Con más detalle', grupo: 'largo', tipo: 'estilo', texto: 'En el chat, responde con detalle y explica el porqué.' },
  { k: 'lista', t: 'En lista', grupo: 'forma', tipo: 'estilo', texto: 'En el chat, responde en lista, un punto por línea.' },
  { k: 'parrafo', t: 'En párrafos', grupo: 'forma', tipo: 'estilo', texto: 'En el chat, responde en párrafos, sin listas.' },
  { k: 'pegar', t: 'Lista para pegar', grupo: 'uso', tipo: 'estilo', texto: 'En el chat, da solo el texto listo para pegar en el informe, sin comentarios.' },
];
/** Útil: seguir como esta. No útil: lo contrario de como vino. */
export function preferenciasIa(html: string, util: boolean): PreferenciaIa[] {
  const larga = textoPlanoIa(html).length > 700, lista = /<(?:ul|ol)\b/i.test(html);
  const quiere = util ? [larga ? 'detalle' : 'corta', lista ? 'lista' : 'parrafo'] : [larga ? 'corta' : 'detalle', lista ? 'parrafo' : 'lista', 'pegar'];
  return quiere.map((k) => PREFERENCIAS_IA.find((p) => p.k === k)!);
}

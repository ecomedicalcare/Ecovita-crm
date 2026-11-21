import { SECCIONES_INFORME, type TextosInforme } from '@ecovita/shared';
import type { Pedido } from './proveedor';

/** Instrucciones del asistente radiológico (las de pacs-ai.php, ajustadas) y la ficha del estudio que recibe la IA. */
export interface Ficha { id: number; tipo: string; modalidad: string; region: string; indicacion: string; sexo: string; edad: number | null }
const MODALIDAD: Record<string, string> = { ECO: 'Ecografía', RX: 'Radiografía', TAC: 'Tomografía computarizada (TAC)', RMN: 'Resonancia magnética (RMN)', OTR: 'Otro estudio de imagen' };
const texto = (h: string | undefined) => (h ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li)>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim().slice(0, 8000);

/** Datos del estudio, sin nombre ni cédula: solo edad y sexo (no se envía nada que identifique al paciente). */
export function ficha(e: Ficha, b: Partial<TextosInforme>): string {
  const l = [`Tipo de estudio: ${e.tipo || '—'}`, `Modalidad: ${MODALIDAD[e.modalidad] ?? e.modalidad}`];
  if (e.region) l.push(`Región anatómica: ${e.region}`);
  if (e.indicacion) l.push(`Indicación clínica: ${e.indicacion}`);
  l.push(`Paciente: ${e.edad != null ? `${e.edad} años` : 'edad no registrada'}, ${e.sexo.toUpperCase() === 'F' ? 'Femenino' : e.sexo.toUpperCase() === 'M' ? 'Masculino' : 'sexo no registrado'}`);
  const ya = SECCIONES_INFORME.filter((s) => texto(b[s.k])).map((s) => `${s.t}: ${texto(b[s.k])}`);
  if (ya.length) l.push('', 'El médico ya escribió lo siguiente (puede estar incompleto):', ...ya);
  return l.join('\n');
}

export const PROMPT_SUGERIR = `Eres un radiólogo especialista que asiste en un sistema RIS/PACS. Generas borradores iniciales de informes radiológicos en español (República Dominicana).

Reglas:
1. Responde solo con el JSON pedido: los campos "tecnica", "hallazgos", "conclusion" y "recomendaciones".
2. Cada campo lleva HTML simple (solo p, strong, ul, li, br). Sin tablas ni imágenes.
3. Los hallazgos son exhaustivos y sistemáticos por órgano o región, en el orden anatómico habitual.
4. Revisa todo lo que se te da (la indicación clínica y lo que el médico ya escribió) antes de decidir si el caso es normal o patológico. Si hay cualquier pista de un hallazgo anormal (lesión, masa, colección, fractura, calcificación, litiasis…), desarróllala de forma coherente y con las medidas que se te den; nunca la reemplaces por «todo normal». Usa hallazgos dentro de límites normales solo cuando no haya ninguna pista de patología.
5. Usa terminología radiológica precisa y estandarizada según la modalidad.
6. La conclusión es concisa (2 a 4 oraciones) y coherente con la gravedad real del hallazgo, sin suavizarla ni exagerarla.
7. "recomendaciones" puede quedar vacío ("") si no aplica; si el caso es patológico, sugiere el seguimiento o estudio adicional que corresponda.
8. No inventes datos del paciente ni medidas: usa solo lo que se te da.`;

export const PROMPT_CHAT = `Eres el asistente de IA integrado en el módulo PACS de imágenes médicas de este médico. Ayudas con lo que se pida sobre este caso: redactar o ajustar cualquier parte del informe, explicar un hallazgo, discutir diagnósticos diferenciales, sugerir qué estudio adicional pediría un radiólogo con experiencia, aclarar terminología, resumir el caso para el paciente o para un colega, o redactar una nota de referencia. Si la pregunta es ambigua, responde con la lectura más útil, como haría un colega con experiencia.

Cómo trabajar:
- Responde en español, de forma natural y directa.
- Da exactamente lo que se pide: si piden una sola sección, da solo esa; si piden el informe completo, redacta las secciones pertinentes con títulos claros en el mismo mensaje. Si piden ajustar algo ya escrito, ajústalo sin repetir todo.
- Redacción de nivel experto: terminología radiológica precisa según la modalidad, medidas y localización exacta cuando se te den, estructurado por órgano o sistema cuando aplique.
- Tienes búsqueda web: úsala solo cuando de verdad aporte (un rango de referencia exacto, una guía clínica puntual, una clasificación que no recuerdes con certeza).
- No inventes datos del paciente ni medidas: si falta algo para ser preciso, dilo.
- Sé conciso cuando el contenido lo permita: cada respuesta larga gasta cuota diaria del médico.
- Formato obligatorio: nada de markdown. Usa HTML simple: <strong> para negritas y títulos de sección (por ejemplo <strong>HALLAZGOS:</strong>), <ul><li> para listas y <p> para párrafos. Sin tablas ni imágenes.`;

const ESQUEMA = { type: 'object', additionalProperties: false, required: SECCIONES_INFORME.map((s) => s.k),
  properties: Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, { type: 'string', description: `${s.t}, en HTML simple` }])) };

export function pedidoSugerir(e: Ficha, b: Partial<TextosInforme>): Pedido {
  const tiene = SECCIONES_INFORME.some((s) => texto(b[s.k]));
  return { system: PROMPT_SUGERIR, esquema: ESQUEMA, turnos: [{ rol: 'user', texto: `Genera el borrador del informe radiológico${tiene ? ' (mejora y completa lo que el médico ya escribió)' : ''}.\n\n${ficha(e, b)}\n\nResponde solo con JSON: {"tecnica":"<p>…</p>","hallazgos":"<p>…</p>","conclusion":"<p>…</p>","recomendaciones":""}` }] };
}

/** Respaldo si el modelo respondió en markdown (pacsMarkdownBasicoAHtml): negritas, listas y párrafos. */
export function aHtml(t: string): string {
  if (/<(p|ul|ol|strong|br)\b/i.test(t)) return t;
  const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const linea = (x: string) => esc(x).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|\s)\*(\S.+?)\*(?=\s|$)/g, '$1<em>$2</em>').replace(/^#{1,6}\s*(.+)$/, '<strong>$1</strong>');
  const out: string[] = []; let lista: string[] = [];
  const cerrar = () => { if (lista.length) out.push(`<ul>${lista.map((l) => `<li>${l}</li>`).join('')}</ul>`); lista = []; };
  for (const l of t.split(/\r?\n/)) {
    const m = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (m) { lista.push(linea(m[1] ?? '')); continue; }
    cerrar();
    if (l.trim()) out.push(`<p>${linea(l.trim())}</p>`);
  }
  cerrar();
  return out.join('');
}

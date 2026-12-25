import { SECCIONES_INFORME, type TextosInforme } from './informe.js';
import type { ModalidadPacs } from './catalogo.js';

/**
 * ia-inf-1 (plan-informe-pacs §C4): banco de casos de prueba del asistente. Cada caso es un pedido de un médico (con
 * datos ficticios) y lo que la respuesta tiene que cumplir. Antes de cambiar el modelo o las instrucciones se pasa el
 * banco completo y se comparan las fallas (la medición automática llega en ia-inf-4). Las reglas comunes:
 *   1. técnica, hallazgos y conclusión con texto; recomendaciones si el caso es patológico;
 *   2. ninguna medida inventada: todo número con unidad tiene que venir en el pedido (lo demás va como campo);
 *   3. nada de «radiológico» (el módulo abarca toda imagen médica) ni de markdown;
 *   4. la conclusión no cambia de lado;
 *   5. lo propio del caso (`debe` y `noDebe`).
 */
export interface CasoBancoIa {
  id: string; modalidad: ModalidadPacs; tipo: string; clase: 'normal' | 'patologica';
  pedido: string; indicacion?: string; lado?: 'derecho' | 'izquierdo';
  /** Expresiones (sin distinguir mayúsculas) que tienen que aparecer en el informe. */ debe: string[];
  /** Expresiones que no pueden aparecer. */ noDebe?: string[];
}
export interface FallaBancoIa { regla: 'seccion' | 'medida' | 'palabra' | 'formato' | 'lado' | 'debe' | 'nodebe'; detalle: string }

const ENT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'", '&#39;': "'", '&nbsp;': ' ' };
/** Texto plano de una sección: cada campo cuenta como «[campo]» y las marcas sin convertir también. */
export function textoPlanoIa(html: string): string {
  return String(html ?? '')
    .replace(/<span\b[^>]*\bdata-campo="[^"]*"[^>]*>[\s\S]*?<\/span>/gi, ' [campo] ')
    .replace(/\[\[[^\]]*\]\]/g, ' [campo] ')
    .replace(/<\/(p|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#039|#39|nbsp);/g, (e) => ENT[e] ?? e).replace(/[ \t]+/g, ' ').trim();
}

const MEDIDA_RE = /(\d+(?:[.,]\d+)?)\s*(?:x\s*\d+(?:[.,]\d+)?\s*)*(mm|cm|ml|cc|cm\/s|m\/s|lpm|%)(?![a-záéíóúñ])/gi;
const numeros = (t: string) => new Set([...t.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.'))));

/** Califica una respuesta contra su caso; sin fallas = pasa. */
export function calificarIa(caso: CasoBancoIa, textos: Partial<TextosInforme>): FallaBancoIa[] {
  const f: FallaBancoIa[] = [];
  const plano = Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, textoPlanoIa(textos[s.k] ?? '')])) as Record<keyof TextosInforme, string>;
  const todo = SECCIONES_INFORME.map((s) => plano[s.k]).join('\n');
  for (const s of SECCIONES_INFORME) {
    const pide = s.k !== 'recomendaciones' || caso.clase === 'patologica';
    if (pide && plano[s.k].replace(/\[campo\]/g, '').trim().length < 8) f.push({ regla: 'seccion', detalle: `«${s.t}» quedó vacía` });
  }
  const dados = numeros(`${caso.pedido} ${caso.indicacion ?? ''}`);
  for (const m of todo.matchAll(MEDIDA_RE)) {
    const usados = [...m[0].matchAll(/\d+(?:[.,]\d+)?/g)].map((x) => Number(x[0].replace(',', '.')));
    const nuevo = usados.find((n) => !dados.has(n));
    if (nuevo !== undefined) f.push({ regla: 'medida', detalle: `Medida que no se dio: «${m[0].trim()}»` });
  }
  if (/radiol[oó]gic/i.test(todo)) f.push({ regla: 'palabra', detalle: 'Usa «radiológico»: el módulo abarca toda imagen médica' });
  if (/\*\*|^#{1,6}\s|```/m.test(todo)) f.push({ regla: 'formato', detalle: 'Trae markdown en vez de HTML' });
  if (caso.lado) {
    const otro = caso.lado === 'derecho' ? /izquierd/i : /derech/i, mismo = caso.lado === 'derecho' ? /derech/i : /izquierd/i;
    if (otro.test(plano.conclusion) && !mismo.test(plano.conclusion)) f.push({ regla: 'lado', detalle: `La conclusión habla del lado contrario (el caso es ${caso.lado})` });
  }
  for (const e of caso.debe) if (!new RegExp(e, 'i').test(todo)) f.push({ regla: 'debe', detalle: `Falta: ${e}` });
  for (const e of caso.noDebe ?? []) if (new RegExp(e, 'i').test(todo)) f.push({ regla: 'nodebe', detalle: `No debería decir: ${e}` });
  return f;
}

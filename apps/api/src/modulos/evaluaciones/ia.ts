import Anthropic from '@anthropic-ai/sdk';
import { FRECUENCIAS, LAB_VALORES, PROVEEDORES_IA, proveedorIa, type DefProveedorIa, type Extraido, type ProveedorIa } from '@ecovita/shared';
import { env } from '@/lib/env';
import { cfgBool, cfgTexto } from '../acceso/config';
import { err } from './comun';

/**
 * IA externa OPCIONAL para «Extraer con IA» (decisión de Carlos, 19-nov-2026). Usa la misma configuración del CRM
 * (Configuraciones › IA y APIs: ia_proveedor, anthropic_api_key, gemini_api_key, claude_modelo, gemini_modelo) y su
 * propio interruptor eval_ia_activa, apagado de fábrica. Se envía SOLO el documento y una instrucción genérica (ningún
 * dato del paciente aparte de lo que el documento ya trae); la clave nunca sale del servidor.
 */
export interface ConfigIa<P extends ProveedorIa = ProveedorIa> { activa: boolean; proveedor: P; clave: string; modelo: string }

/** Clave y modelo de un proveedor (ia-inf-1: Claude, ChatGPT o Gemini; la de Claude también puede venir del servidor). */
async function de<P extends ProveedorIa>(p: DefProveedorIa & { k: P }): Promise<ConfigIa<P>> {
  const clave = ((p.k === 'claude' ? env().ANTHROPIC_API_KEY : '') || (await cfgTexto(p.clave, ''))).trim();
  return { activa: await cfgBool('eval_ia_activa', false), proveedor: p.k, clave, modelo: (await cfgTexto(p.modelo, p.modeloDef)).trim() || p.modeloDef };
}

/** El proveedor elegido en Configuraciones › Inteligencia › IA y APIs. */
export const configIa = async (): Promise<ConfigIa> => de(proveedorIa(await cfgTexto('ia_proveedor', 'claude')));

/**
 * Lectura de documentos (Evaluación y Gasto Express): solo Claude o Gemini. Si el elegido es ChatGPT se usa el que tenga
 * clave (primero Claude); si ninguno la tiene, vuelve sin clave y el módulo dice que falta configurarla.
 */
export async function configIaDocumentos(): Promise<ConfigIa<'claude' | 'gemini'>> {
  const c = await configIa();
  if (c.proveedor !== 'openai') return c as ConfigIa<'claude' | 'gemini'>;
  const [cl, ge] = await Promise.all(PROVEEDORES_IA.filter((p): p is DefProveedorIa & { k: 'claude' | 'gemini' } => p.k !== 'openai').map((p) => de(p)));
  return cl!.clave || !ge!.clave ? cl! : ge!;
}

const nulo = (t: string) => ({ type: ['number', 'null'], description: t });
const obj = (props: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, required: Object.keys(props), properties: props });
/** Forma de la respuesta por categoría (la misma de la lectura local). */
function esquema(cat: string): Record<string, unknown> {
  const oido = obj(Object.fromEntries(FRECUENCIAS.map((f) => [String(f), nulo(`Umbral en dB HL a ${f} Hz`)])));
  if (cat === 'audiometria') return obj({ od: oido, oi: oido });
  if (cat === 'espirometria') return obj({ fvc: nulo('FVC en litros'), fvc_pct: nulo('FVC % del predicho'), fev1: nulo('FEV1 en litros'), fev1_pct: nulo('FEV1 % del predicho'), ratio: nulo('FEV1/FVC en %') });
  if (cat === 'laboratorio') return obj(Object.fromEntries(LAB_VALORES.map(([k, t, u]) => [k, nulo(`${t} en ${u}`)])));
  return obj({ resultado: { type: 'string', enum: ['', 'normal', 'anormal'] }, hallazgos: { type: 'string', description: 'Hallazgos o conclusión del radiólogo, textual' } });
}
const INSTRUCCION = 'Eres un asistente que transcribe reportes médicos. Extrae del documento adjunto solo los valores que aparecen escritos; '
  + 'si un valor no está, usa null (o cadena vacía). No inventes ni calcules nada. Devuelve únicamente el JSON pedido.';

function aExtraido(cat: string, j: Record<string, unknown>): Extraido {
  const r: Extraido = { categoria: cat, fuente: 'ia', encontrados: 0 };
  const limpio = (o: unknown) => Object.fromEntries(Object.entries((o ?? {}) as Record<string, unknown>).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))) as Record<string, number>;
  if (cat === 'audiometria') r.audio = { od: limpio(j.od), oi: limpio(j.oi) };
  else if (cat === 'espirometria') { const e = limpio(j); r.espiro = { fvc: e.fvc ?? null, fvc_pct: e.fvc_pct ?? null, fev1: e.fev1 ?? null, fev1_pct: e.fev1_pct ?? null, ratio: e.ratio ?? null }; }
  else if (cat === 'laboratorio') r.lab = limpio(j);
  else r.rx = { resultado: j.resultado === 'normal' || j.resultado === 'anormal' ? j.resultado : '', hallazgos: String(j.hallazgos ?? '').slice(0, 1000) };
  return r;
}

async function conClaude(c: ConfigIa, cat: string, b64: string, mime: string): Promise<Record<string, unknown>> {
  const cliente = new Anthropic({ apiKey: c.clave, timeout: 90_000, maxRetries: 1 });
  const archivo = mime === 'application/pdf'
    ? { type: 'document' as const, source: { type: 'base64' as const, media_type: 'application/pdf' as const, data: b64 } }
    : { type: 'image' as const, source: { type: 'base64' as const, media_type: mime as 'image/png' | 'image/jpeg' | 'image/webp', data: b64 } };
  try {
    const m = await cliente.messages.create({
      model: c.modelo, max_tokens: 4000, system: INSTRUCCION,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: esquema(cat) } },
      messages: [{ role: 'user', content: [archivo, { type: 'text', text: `Tipo de estudio: ${cat}. Extrae los valores.` }] }],
    });
    if (m.stop_reason === 'refusal') throw err('La IA no quiso leer este documento. Usa la lectura local o escribe los valores.', 422, 'ia_rechazo');
    const t = m.content.find((x) => x.type === 'text');
    return JSON.parse(t && t.type === 'text' ? t.text : '{}') as Record<string, unknown>;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw err('La clave de Anthropic no es válida (revísala en Configuraciones).', 502, 'ia_clave');
    if (e instanceof Anthropic.RateLimitError) throw err('El proveedor de IA está saturado; intenta en un minuto.', 503, 'ia_saturada');
    if (e instanceof Anthropic.APIError) throw err(`El proveedor de IA respondió con un error (${e.status ?? 'sin código'}).`, 502, 'ia_error');
    throw e;
  }
}

async function conGemini(c: ConfigIa, cat: string, b64: string, mime: string): Promise<Record<string, unknown>> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.modelo)}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(90_000), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.clave },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: INSTRUCCION }] },
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: b64 } }, { text: `Tipo de estudio: ${cat}. JSON con esta forma: ${JSON.stringify(esquema(cat))}` }] }],
      generationConfig: { responseMimeType: 'application/json' } }),
  }).catch(() => null);
  if (!res?.ok) throw err(`Gemini no respondió${res ? ` (${res.status})` : ''}. Usa la lectura local o intenta más tarde.`, 502, 'ia_error');
  const j = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  try { return JSON.parse(j.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}') as Record<string, unknown>; } catch { return {}; }
}

export async function llamarIa(c: ConfigIa<'claude' | 'gemini'>, cat: string, b: Buffer, ext: string): Promise<Extraido> {
  const mime = ext === 'pdf' ? 'application/pdf' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
  const j = c.proveedor === 'gemini' ? await conGemini(c, cat, b.toString('base64'), mime) : await conClaude(c, cat, b.toString('base64'), mime);
  return aExtraido(cat, j);
}

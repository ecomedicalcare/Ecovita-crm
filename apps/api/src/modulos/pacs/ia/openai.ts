import type { ConfigIa } from '../../evaluaciones/ia';
import { err } from '../comun';
import { parar, traducir, type Pedido, type Respuesta } from './proveedor';
import { cortada, eventos, type Oyente } from './vivo';
import { HttpError } from '@/lib/http';

/**
 * ia-inf-1 (plan-informe-pacs §C3): ChatGPT por REST (Chat Completions), con la clave y el modelo de Configuración ›
 * Inteligencia › IA y APIs. Con esquema, la respuesta sale como JSON estricto; la búsqueda web no se usa con OpenAI.
 */
interface RespOpenAi {
  error?: { message?: string };
  usage?: { total_tokens?: number; prompt_tokens?: number };
  choices?: { finish_reason?: string; delta?: { content?: string | null; refusal?: string | null }; message?: { content?: string | null; refusal?: string | null } }[];
}

const RECHAZO = 'La IA no quiso responder esta consulta. Reformúlala o escribe el informe a mano.';
/** Por partes: el último evento trae lo que se cobra, sin texto. */
async function openAiVivo(cuerpo: ReadableStream<Uint8Array>, x: Pedido, oye: Oyente, desdeMs: number): Promise<Respuesta> {
  let texto = '', uso: RespOpenAi['usage'], larga = false;
  try {
    for await (const j of eventos<RespOpenAi>(cuerpo)) {
      if (j.error) throw traducir('openai', j.error.message ?? '');
      const d = j.choices?.[0]?.delta;
      if (j.choices?.[0]?.finish_reason === 'length') larga = true;
      if (d?.refusal) throw err(RECHAZO, 422, 'ia_rechazo');
      uso = j.usage ?? uso;
      if (d?.content) { texto += d.content; oye.texto(d.content); }
    }
  } catch (e) {
    if (oye.senal.aborted) return parar(x, texto, desdeMs);
    throw texto || !(e instanceof HttpError) ? cortada() : e;
  }
  if (!texto.trim()) throw err('La IA no devolvió texto en su respuesta.', 502, 'ia_vacia');
  if (!uso?.total_tokens) return { ...parar(x, texto, desdeMs), parada: false, cortada: larga };
  const tokens = uso.total_tokens, entrada = uso.prompt_tokens ?? 0;
  return { texto: texto.trim(), tokens, entrada, salida: Math.max(0, tokens - entrada), cortada: larga };
}

export async function conOpenAi(c: ConfigIa, x: Pedido): Promise<Respuesta> {
  const desdeMs = Date.now(), cuerpo = {
    model: c.modelo, max_completion_tokens: x.maxTokens ?? 8000,
    messages: [{ role: 'system', content: x.system }, ...x.turnos.map((t) => ({ role: t.rol, content: t.texto }))],
    ...(x.esquema ? { response_format: { type: 'json_schema', json_schema: { name: 'informe', strict: true, schema: x.esquema } } } : {}),
    ...(x.oye ? { stream: true, stream_options: { include_usage: true } } : {}),
  };
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', signal: x.oye?.senal ?? AbortSignal.timeout(x.espera ?? 120_000), headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.clave}` }, body: JSON.stringify(cuerpo),
  }).catch(() => null);
  if (!res) { if (x.oye?.senal.aborted) return parar(x, '', desdeMs); throw err('No hubo conexión con OpenAI. Intenta de nuevo.', 502, 'ia_conexion'); }
  if (x.oye && res.ok && res.body) return openAiVivo(res.body, x, x.oye, desdeMs);
  const j = (await res.json().catch(() => ({}))) as RespOpenAi;
  if (!res.ok) throw traducir('openai', j.error?.message ?? `HTTP ${res.status}`, res.status);
  const m = j.choices?.[0]?.message;
  if (m?.refusal) throw err(RECHAZO, 422, 'ia_rechazo');
  const texto = (m?.content ?? '').trim();
  if (!texto) throw err(j.choices?.[0]?.finish_reason === 'length' ? 'La respuesta de la IA quedó cortada. Intenta de nuevo.' : 'La IA no devolvió texto en su respuesta.', 502, 'ia_vacia');
  const tokens = j.usage?.total_tokens ?? 0, entrada = j.usage?.prompt_tokens ?? 0;
  return { texto, tokens, entrada, salida: Math.max(0, tokens - entrada), cortada: j.choices?.[0]?.finish_reason === 'length' };
}

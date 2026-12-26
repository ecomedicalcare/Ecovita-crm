import type { ConfigIa } from '../../evaluaciones/ia';
import { err } from '../comun';
import { traducir, type Pedido, type Respuesta } from './proveedor';

/**
 * ia-inf-1 (plan-informe-pacs §C3): ChatGPT por REST (Chat Completions), con la clave y el modelo de Configuraciones ›
 * Inteligencia › IA y APIs. Con esquema, la respuesta sale como JSON estricto; la búsqueda web no se usa con OpenAI.
 */
interface RespOpenAi {
  error?: { message?: string };
  usage?: { total_tokens?: number; prompt_tokens?: number };
  choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[];
}

export async function conOpenAi(c: ConfigIa, x: Pedido): Promise<Respuesta> {
  const cuerpo = {
    model: c.modelo, max_completion_tokens: x.maxTokens ?? 8000,
    messages: [{ role: 'system', content: x.system }, ...x.turnos.map((t) => ({ role: t.rol, content: t.texto }))],
    ...(x.esquema ? { response_format: { type: 'json_schema', json_schema: { name: 'informe', strict: true, schema: x.esquema } } } : {}),
  };
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', signal: AbortSignal.timeout(120_000), headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.clave}` }, body: JSON.stringify(cuerpo),
  }).catch(() => null);
  if (!res) throw err('No hubo conexión con OpenAI. Intenta de nuevo.', 502, 'ia_conexion');
  const j = (await res.json().catch(() => ({}))) as RespOpenAi;
  if (!res.ok) throw traducir('openai', j.error?.message ?? `HTTP ${res.status}`, res.status);
  const m = j.choices?.[0]?.message;
  if (m?.refusal) throw err('La IA no quiso responder esta consulta. Reformúlala o escribe el informe a mano.', 422, 'ia_rechazo');
  const texto = (m?.content ?? '').trim();
  if (!texto) throw err(j.choices?.[0]?.finish_reason === 'length' ? 'La respuesta de la IA quedó cortada. Intenta de nuevo.' : 'La IA no devolvió texto en su respuesta.', 502, 'ia_vacia');
  const tokens = j.usage?.total_tokens ?? 0, entrada = j.usage?.prompt_tokens ?? 0;
  return { texto, tokens, entrada, salida: Math.max(0, tokens - entrada) };
}

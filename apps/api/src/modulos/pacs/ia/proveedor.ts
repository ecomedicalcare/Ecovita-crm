import Anthropic from '@anthropic-ai/sdk';
import type { MessageStream } from '@anthropic-ai/sdk/lib/MessageStream';
import { proveedorIa, type FuenteEco } from '@ecovita/shared';
import type { ConfigIa } from '../../evaluaciones/ia';
import { HttpError } from '@/lib/http';
import { err } from '../comun';
import { conOpenAi } from './openai';
import { cortada, entradaDe, eventos, salidaParada, type Oyente } from './vivo';

/**
 * Llamada al proveedor de IA del asistente del informe: Claude con el SDK oficial, ChatGPT (openai.ts) o Gemini por
 * REST, con la clave y el modelo de Configuración › Inteligencia › IA y APIs. La clave nunca sale del servidor y los
 * errores se traducen a mensajes claros.
 */
export interface Turno { rol: 'user' | 'assistant'; texto: string }
export interface Pedido { system: string; turnos: Turno[]; esquema?: Record<string, unknown>; web?: boolean; maxTokens?: number; esfuerzo?: 'low' | 'medium'; /** Lo más que se espera, en ms y sin reintentos (alguien está mirando un chat). */ espera?: number; /** Ronda 2: la respuesta por partes y cómo pararla. */ oye?: Oyente }
/** `entrada` y `salida`: los tokens que se cobran (lo guardado en caché ya viene pesado), para calcular el costo (eco-7). */
/** Con `web`: cuántas búsquedas se cobran y las páginas que citó (eco-7b). */
export interface Respuesta { texto: string; tokens: number; entrada: number; salida: number; busquedas?: number; fuentes?: FuenteEco[]; /** La persona la paró: `texto` es lo que alcanzó a llegar. */ parada?: boolean; /** Llegó al largo máximo: está incompleta. */ cortada?: boolean }

/** Sin repetir y solo páginas web, hasta 8. */
const unicas = (f: { titulo?: string | null; url?: string | null }[]): FuenteEco[] =>
  [...new Map(f.flatMap((x) => (x.url && /^https?:\/\//.test(x.url) ? [[x.url, { titulo: (x.titulo || x.url).slice(0, 160), url: x.url }] as const] : []))).values()].slice(0, 8);

/** Lo más que se cuenta por cada búsqueda parada, en fichas de las páginas que trae. */
const PAGINAS_BUSQUEDA = 15_000;
const nombre = (p: string) => proveedorIa(p).t;
const otro = (p: string) => (p === 'claude' ? 'otro proveedor' : 'Claude');

/** El código HTTP manda; el texto queda de respaldo (saldo agotado, cuota, clave, saturado). */
export function traducir(prov: string, msg: string, http = 0, breve = false) {
  const m = msg.toLowerCase(), n = nombre(prov);
  if (/prepayment|credits are depleted|credit balance|insufficient credit/.test(m) || http === 402)
    return err(`Se acabó el saldo prepagado de ${n} (créditos de la cuenta del proveedor). Recárgalo o cambia a ${otro(prov)} en Configuración › IA y APIs.`, 502, 'ia_saldo');
  if (/quota/.test(m)) return err(`Se agotó la cuota de ${n} para hoy (límite del proveedor). Espera a que se reinicie o cambia a ${otro(prov)} en Configuración › IA y APIs.`, 503, 'ia_cuota');
  if (http === 429 || /rate limit/.test(m)) return err(`${n} está recibiendo demasiadas solicitudes. Espera unos segundos y vuelve a intentar.`, 503, 'ia_saturada');
  if ([502, 503, 529].includes(http) || /overloaded|high demand/.test(m)) return err(`${n} está saturado en este momento. Intenta de nuevo en un minuto.`, 503, 'ia_saturada');
  if (http === 401 || http === 403 || /api key|unauthorized|invalid_api_key/.test(m)) return err(`La clave de ${n} no es válida: revísala en Configuración › IA y APIs.`, 502, 'ia_clave');
  // Un 4xx (modelo que ya no existe, pedido mal hecho) se rechaza sin cobrar
  return err(`${n} respondió con un error${http ? ` (${http})` : ''}${breve ? '. Avisa al administrador.' : `: ${msg.slice(0, 200)}`}`, 502, http >= 400 && http < 500 ? 'ia_pedido' : 'ia_error');
}

/** La falta de conexión también es un APIError, sin código: se mira primero. */
export const deAnthropic = (e: unknown, breve = false) => (e instanceof Anthropic.APIConnectionError ? err('No hubo conexión con Anthropic. Intenta de nuevo.', 502, 'ia_conexion')
  : e instanceof Anthropic.APIError ? traducir('claude', e.message, e.status ?? 0, breve) : e);

async function conClaude(c: ConfigIa, x: Pedido): Promise<Respuesta> {
  const cliente = new Anthropic({ apiKey: c.clave, timeout: x.espera ?? 120_000, maxRetries: x.espera ? 0 : 1 });
  const u = { entrada: 0, salida: 0, tokens: 0, busquedas: 0 }, max = x.maxTokens ?? 8000, oye = x.oye;
  let visto = '', dicho = 0, buscas = 0, cortado = false, desdeMs = Date.now(), enVivo: MessageStream<null> | null = null;
  const entradaDeUso = (g: Anthropic.Usage) => Math.ceil((g.input_tokens ?? 0) + (g.cache_creation_input_tokens ?? 0) * 1.25 + (g.cache_read_input_tokens ?? 0) * 0.1);
  try {
    const mensajes: Anthropic.MessageParam[] = x.turnos.map((t, i) => ({ role: t.rol,
      // Lo ya hablado no cambia de un mensaje a otro: se guarda en caché junto con las instrucciones
      content: i === x.turnos.length - 2 ? [{ type: 'text', text: t.texto, cache_control: { type: 'ephemeral' } }] : t.texto }));
    let bloques: Anthropic.ContentBlock[] = [];
    // Al buscar, puede hacer una pausa a medias: se le devuelve lo que lleva para que siga
    for (let vuelta = 0; ; vuelta++) {
      const cuerpo = {
        model: c.modelo, max_tokens: max,
        system: [{ type: 'text', text: x.system, cache_control: { type: 'ephemeral' } }], messages: mensajes,
        output_config: { effort: x.esfuerzo ?? 'medium', ...(x.esquema ? { format: { type: 'json_schema' as const, schema: x.esquema } } : {}) },
        ...(x.web ? { tools: [{ type: 'web_search_20260318' as const, name: 'web_search' as const, max_uses: 3 }] } : {}),
      } satisfies Anthropic.MessageCreateParamsNonStreaming;
      if (oye) {
        enVivo = cliente.messages.stream(cuerpo, { signal: oye.senal });
        enVivo.on('text', (t) => { visto += t; dicho += t.length; oye.texto(t); });
        // Lo dicho antes de buscar sobra, igual que abajo
        enVivo.on('streamEvent', (ev) => { if (ev.type === 'content_block_start' && ev.content_block.type === 'server_tool_use') { visto = ''; buscas++; oye.busca(); } });
      }
      const m = enVivo ? await enVivo.finalMessage() : await cliente.messages.create(cuerpo);
      const g = m.usage, salida = g.output_tokens ?? 0;
      u.salida += salida; u.tokens += (g.input_tokens ?? 0) + salida; u.busquedas += g.server_tool_use?.web_search_requests ?? 0;
      u.entrada += entradaDeUso(g); enVivo = null; dicho = 0; buscas = 0; desdeMs = Date.now(); cortado = m.stop_reason === 'max_tokens';
      bloques = [...bloques, ...m.content];
      // Con esquema, el modelo puede no lograr cumplirlo: se descarta y se pide intentar de nuevo
      if ((m.stop_reason as string) === 'schema_enforcement_failed') throw err('La IA no devolvió un formato válido. Intenta de nuevo.', 502, 'ia_formato');
      if (m.stop_reason === 'refusal') throw err('La IA no quiso responder esta consulta. Reformúlala o escribe el informe a mano.', 422, 'ia_rechazo');
      if (m.stop_reason !== 'pause_turn' || vuelta >= 2) break;
      mensajes.push({ role: 'assistant', content: m.content });
    }
    // Lo dicho antes de buscar («voy a revisar…») sobra; y con citas, una frase viene partida en varios bloques
    const desde = bloques.reduce((n, b, i) => (b.type !== 'text' && b.type !== 'thinking' && b.type !== 'redacted_thinking' ? i + 1 : n), 0);
    const partes = bloques.slice(desde).flatMap((b) => (b.type === 'text' && b.text ? [b] : []));
    const texto = partes.map((b) => b.text).join(x.web ? '' : '\n').trim();
    if (!texto) throw err('La IA no devolvió texto en su respuesta.', 502, 'ia_vacia');
    return { texto, ...u, cortada: cortado, fuentes: unicas(partes.flatMap((b) => (b.citations ?? []).flatMap((k) => (k.type === 'web_search_result_location' ? [{ titulo: k.title, url: k.url }] : [])))) };
  } catch (e) {
    if (oye?.senal.aborted) {
      // Lo buscado y las páginas leídas solo se saben al final: se cuentan las búsquedas vistas, con lo más que trae cada una
      const g = enVivo?.currentMessage?.usage, salida = salidaParada(dicho, max, Date.now() - desdeMs), entrada = u.entrada + (g ? entradaDeUso(g) : entradaDe(x)) + buscas * PAGINAS_BUSQUEDA;
      return { texto: visto.trim(), entrada, salida: u.salida + salida, tokens: entrada + u.salida + salida, busquedas: u.busquedas + buscas, parada: true };
    }
    if (visto) throw e instanceof HttpError ? e : cortada();
    const y = deAnthropic(e);
    // Falló en la segunda vuelta: la primera sí se cobró
    throw u.tokens && y instanceof HttpError ? err(y.message, 502, 'ia_error') : y;
  }
}

interface RespGemini { error?: { message?: string }; usageMetadata?: { totalTokenCount?: number; promptTokenCount?: number };
  candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] }; groundingMetadata?: { webSearchQueries?: string[]; groundingChunks?: { web?: { uri?: string; title?: string } }[] } }[] }

/** Lo que se cobra de una respuesta parada en OpenAI o Gemini, que no dicen cuánto iba. */
export function parar(x: Pedido, texto: string, desdeMs: number, web = false): Respuesta {
  const entrada = entradaDe(x), salida = salidaParada(texto.length, x.maxTokens ?? 8000, Date.now() - desdeMs);
  return { texto: texto.trim(), entrada, salida, tokens: entrada + salida, busquedas: web ? 3 : 0, parada: true };
}

async function geminiVivo(cuerpo: ReadableStream<Uint8Array>, x: Pedido, oye: Oyente, desdeMs: number): Promise<Respuesta> {
  let texto = '', uso: RespGemini['usageMetadata'], g: NonNullable<RespGemini['candidates']>[number]['groundingMetadata'], fin = '';
  try {
    for await (const j of eventos<RespGemini>(cuerpo)) {
      if (j.error) throw traducir('gemini', j.error.message ?? '');
      const k = j.candidates?.[0], t = (k?.content?.parts ?? []).map((p) => p.text ?? '').join('');
      uso = j.usageMetadata ?? uso; g = k?.groundingMetadata ?? g; fin = k?.finishReason ?? fin;
      if (t) { texto += t; oye.texto(t); }
    }
  } catch (e) {
    if (oye.senal.aborted) return parar(x, texto, desdeMs, x.web);
    throw texto || !(e instanceof HttpError) ? cortada() : e;
  }
  if (!texto.trim()) throw fin && fin !== 'STOP' ? traducir('gemini', fin) : err('La IA no devolvió texto en su respuesta.', 502, 'ia_vacia');
  const tokens = uso?.totalTokenCount ?? 0, entrada = uso?.promptTokenCount ?? 0;
  return { texto: texto.trim(), ...(tokens ? { tokens, entrada, salida: Math.max(0, tokens - entrada) } : { ...parar(x, texto, desdeMs), parada: false }), cortada: fin === 'MAX_TOKENS', busquedas: g?.webSearchQueries?.length ?? 0 };
}

async function conGemini(c: ConfigIa, x: Pedido): Promise<Respuesta> {
  const cuerpo = {
    systemInstruction: { parts: [{ text: x.system }] },
    contents: x.turnos.map((t) => ({ role: t.rol === 'assistant' ? 'model' : 'user', parts: [{ text: t.texto }] })),
    generationConfig: { maxOutputTokens: x.maxTokens ?? 8000, temperature: x.esquema ? 0.4 : 0.5, ...(x.esquema ? { responseMimeType: 'application/json' } : {}) },
    ...(x.web ? { tools: [{ google_search: {} }] } : {}),
  };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.modelo)}:`, oye = x.oye, desdeMs = Date.now();
  const res = await fetch(oye ? `${url}streamGenerateContent?alt=sse` : `${url}generateContent`, {
    method: 'POST', signal: oye?.senal ?? AbortSignal.timeout(x.espera ?? 90_000), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.clave }, body: JSON.stringify(cuerpo),
  }).catch(() => null);
  if (!res) { if (oye?.senal.aborted) return parar(x, '', desdeMs, x.web); throw err('No hubo conexión con Gemini. Intenta de nuevo.', 502, 'ia_conexion'); }
  if (oye && res.ok && res.body) return geminiVivo(res.body, x, oye, desdeMs);
  const j = (await res.json().catch(() => ({}))) as RespGemini;
  const partes = j.candidates?.[0]?.content?.parts ?? [];
  if (!res.ok || !partes.length) throw traducir('gemini', j.error?.message ?? j.candidates?.[0]?.finishReason ?? `HTTP ${res.status}`, res.ok ? 0 : res.status);
  const texto = partes.map((p) => p.text ?? '').join('\n').trim();
  if (!texto) throw err('La IA no devolvió texto en su respuesta.', 502, 'ia_vacia');
  const tokens = j.usageMetadata?.totalTokenCount ?? 0, entrada = j.usageMetadata?.promptTokenCount ?? 0;
  const g = j.candidates?.[0]?.groundingMetadata;
  return { texto, tokens, entrada, salida: Math.max(0, tokens - entrada), cortada: j.candidates?.[0]?.finishReason === 'MAX_TOKENS', busquedas: g?.webSearchQueries?.length ?? 0, fuentes: unicas((g?.groundingChunks ?? []).map((k) => ({ titulo: k.web?.title, url: k.web?.uri }))) };
}

export const preguntar = (c: ConfigIa, x: Pedido) => (c.proveedor === 'gemini' ? conGemini(c, x) : c.proveedor === 'openai' ? conOpenAi(c, x) : conClaude(c, x));

import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async () => []), uno: vi.fn(async () => null) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/pacs/comun', async () => { const { HttpError } = await import('@/lib/http'); return { err: (t: string, e = 400, c?: string) => new HttpError(e, t, c) }; });
import { eventos, salidaParada, sinMarcaPartida, soltador } from '../src/modulos/pacs/ia/vivo';
import { conOpenAi } from '../src/modulos/pacs/ia/openai';
import { preguntar } from '../src/modulos/pacs/ia/proveedor';
import type { ConfigIa } from '../src/modulos/evaluaciones/ia';

/** Plan de mejoras de la IA, ronda 2 · La respuesta por partes. Ningún proveedor de verdad: fetch simulado. */
const flujo = (partes: string[], seguir = true) => new ReadableStream<Uint8Array>({ start(c) { partes.forEach((p) => c.enqueue(new TextEncoder().encode(p))); if (seguir) c.close(); } });
const cfg = (proveedor: string) => ({ proveedor, modelo: 'ficticio', clave: 'clave-ficticia' }) as unknown as ConfigIa;
const pedido = { system: 'Instrucciones', turnos: [{ rol: 'user' as const, texto: 'Hola' }] };
const oyente = () => { const c = new AbortController(), t: string[] = []; return { c, t, oye: { texto: (x: string) => { t.push(x); }, busca: () => undefined, senal: c.signal } }; };

describe('soltador', () => {
  it('una marca partida en varios trozos sale entera y con el dato real', () => {
    const t: string[] = [], s = soltador((x) => x.replaceAll('[nombre 1]', 'Yokasti'), (x) => { t.push(x); });
    for (const x of ['Para [nom', 'bre', ' 1]: con', 'trol [F1]. [[medida', ': Lóbulo | mm]] fin']) s.texto(x);
    s.fin();
    expect(t.join('')).toBe('Para Yokasti: control [F1]. [[medida: Lóbulo | mm]] fin');
    expect(t.every((x) => !/\[nom/.test(x))).toBe(true);
  });
  it('un corchete que nunca cierra no detiene el texto', () => {
    const t: string[] = [], s = soltador((x) => x, (x) => { t.push(x); });
    s.texto('a [sin cerrar y sigue un rato más largo'); expect(t.join('')).toContain('sigue');
  });
  it('al parar, la marca a medias no se guarda', () => { expect(sinMarcaPartida('Para [nombre')).toBe('Para '); expect(sinMarcaPartida('Para [nombre 1]')).toBe('Para [nombre 1]'); });
  it('al parar tampoco queda un campo o una fuente a medias', () => {
    expect(sinMarcaPartida('<p>Nódulo de [[medida: Diámetro del nódulo mayor | m')).toBe('<p>Nódulo de ');
    expect(sinMarcaPartida('<p>Nódulo de [[medida: L')).toBe('<p>Nódulo de ');
    expect(sinMarcaPartida('Control [F')).toBe('Control ');
    expect(sinMarcaPartida('De [[medida: L | mm]]')).toBe('De [[medida: L | mm]]');
  });
  it('lo parado se cuenta por lo escrito o por el tiempo, lo mayor', () => { expect(salidaParada(250, 8000, 0)).toBe(1600); expect(salidaParada(0, 8000, 40_000)).toBe(4000); expect(salidaParada(0, 8000, 900_000)).toBe(8000); });
});

it('eventos: junta una línea que llega partida, también a mitad de una tilde', async () => {
  const b = new TextEncoder().encode('data: {"a":"acción"}\n\ndata: [DONE]\n'), i = b.indexOf(0xc3) + 1, out: unknown[] = [];
  for await (const x of eventos(new ReadableStream({ start(c) { c.enqueue(b.slice(0, i)); c.enqueue(b.slice(i)); c.close(); } }))) out.push(x);
  expect(out).toEqual([{ a: 'acción' }]);
});

describe('proveedores por partes', () => {
  it('OpenAI: suelta el texto y cobra lo que dice el último evento', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(flujo(['data: {"choices":[{"delta":{"content":"Hola "}}]}\n\n', 'data: {"choices":[{"delta":{"content":"doctor"}}]}\n\ndata: {"choices":[],"usage":{"total_tokens":120,"prompt_tokens":100}}\n\ndata: [DONE]\n\n']))));
    const o = oyente(), r = await conOpenAi(cfg('openai'), { ...pedido, oye: o.oye });
    expect(o.t).toEqual(['Hola ', 'doctor']);
    expect(r).toMatchObject({ texto: 'Hola doctor', entrada: 100, salida: 20 });
  });
  it('OpenAI: al parar devuelve lo que llegó y un gasto que nunca es cero', async () => {
    const o = oyente();
    vi.stubGlobal('fetch', vi.fn(async () => { const s = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"A medias"}}]}\n\n')); o.c.signal.addEventListener('abort', () => c.error(new DOMException('x', 'AbortError'))); } }); return new Response(s); }));
    const p = conOpenAi(cfg('openai'), { ...pedido, oye: o.oye });
    await vi.waitFor(() => expect(o.t).toHaveLength(1)); o.c.abort();
    const r = await p;
    expect(r).toMatchObject({ texto: 'A medias', parada: true });
    expect(r.salida).toBeGreaterThan(1000);
  });
  it('si se corta después de empezar, no pasa a la otra IA: se dice que falló', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { let n = 0; return new Response(new ReadableStream<Uint8Array>({ pull(c) { if (n++) c.error(new Error('red')); else c.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Algo"}}]}\n\n')); } })); }));
    await expect(conOpenAi(cfg('openai'), { ...pedido, oye: oyente().oye })).rejects.toMatchObject({ codigo: 'ia_error' });
  });
  it('una respuesta que llegó al largo máximo sale marcada como incompleta', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(flujo(['data: {"choices":[{"delta":{"content":"Hasta aquí"},"finish_reason":"length"}]}\n\ndata: {"choices":[],"usage":{"total_tokens":120,"prompt_tokens":100}}\n\n']))));
    expect(await conOpenAi(cfg('openai'), { ...pedido, oye: oyente().oye })).toMatchObject({ cortada: true });
  });
  it('Gemini: pide el flujo y suma el uso del último trozo', async () => {
    const f = vi.fn(async (_u: string) => new Response(flujo(['data: {"candidates":[{"content":{"parts":[{"text":"Uno "}]}}]}\r\n\r\n', 'data: {"candidates":[{"content":{"parts":[{"text":"dos"}]},"finishReason":"STOP"}],"usageMetadata":{"totalTokenCount":50,"promptTokenCount":40}}\r\n\r\n'])));
    vi.stubGlobal('fetch', f);
    const o = oyente(), r = await preguntar(cfg('gemini'), { ...pedido, oye: o.oye });
    expect(f.mock.calls[0]![0]).toContain(':streamGenerateContent?alt=sse');
    expect(r).toMatchObject({ texto: 'Uno dos', entrada: 40, salida: 10 });
  });
});

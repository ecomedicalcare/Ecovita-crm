import { HttpError } from './http';

/**
 * seg-eco · El cuerpo de una petición pública, leído con tope: `content-length` lo escribe quien llama y puede faltar, así que se
 * cuenta lo que de verdad llega y se corta al pasarse.
 */
async function leerBytes(req: Request, max: number): Promise<Buffer> {
  const muyGrande = () => new HttpError(413, 'Lo que envió es demasiado grande.', 'muy_grande');
  if (Number(req.headers.get('content-length') ?? 0) > max) throw muyGrande();
  if (!req.body) return Buffer.alloc(0);
  const lector = req.body.getReader(), partes: Uint8Array[] = [];
  for (let total = 0; ; ) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) { await lector.cancel().catch(() => undefined); throw muyGrande(); }
    partes.push(value);
  }
  return Buffer.concat(partes);
}

export const leerTexto = async (req: Request, max: number): Promise<string> => (await leerBytes(req, max)).toString('utf8');

/** Un objeto JSON pequeño; vacío si no lo es (el esquema dice después qué falta). */
export async function leerObjeto(req: Request, max = 20_000): Promise<Record<string, unknown>> {
  const t = await leerTexto(req, max);
  try { const x: unknown = JSON.parse(t); return x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {}; } catch { return {}; }
}

const MB = 1024 * 1024;
/** Lo máximo que admite una petición con sesión: el collage a 300 ppp pesa más que lo demás. */
export const topeDe = (ruta: string) => (ruta === '/api/pacs/collage' ? 60 : 15) * MB;

/**
 * N3-09: si la petición no dice cuánto pesa, el filtro de `proxy.ts` no puede saberlo. Aquí se lee contando y se corta al
 * pasarse. Si sí lo dice, el propio HTTP corta en ese número y no hace falta leerla dos veces.
 */
export async function conTope(req: Request, ruta: string): Promise<Request> {
  if (!req.body || req.headers.has('content-length')) return req;
  const b = await leerBytes(req, topeDe(ruta));
  return new Request(req.url, { method: req.method, headers: req.headers, body: new Uint8Array(b), signal: req.signal });
}

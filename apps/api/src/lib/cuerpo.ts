import { HttpError } from './http';

/**
 * seg-eco · El cuerpo de una petición pública, leído con tope: `content-length` lo escribe quien llama y puede faltar, así que se
 * cuenta lo que de verdad llega y se corta al pasarse.
 */
export async function leerTexto(req: Request, max: number): Promise<string> {
  const muyGrande = () => new HttpError(413, 'Lo que envió es demasiado grande.', 'muy_grande');
  if (Number(req.headers.get('content-length') ?? 0) > max) throw muyGrande();
  if (!req.body) return '';
  const lector = req.body.getReader(), partes: Uint8Array[] = [];
  for (let total = 0; ; ) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) { await lector.cancel().catch(() => undefined); throw muyGrande(); }
    partes.push(value);
  }
  return Buffer.concat(partes).toString('utf8');
}

/** Un objeto JSON pequeño; vacío si no lo es (el esquema dice después qué falta). */
export async function leerObjeto(req: Request, max = 20_000): Promise<Record<string, unknown>> {
  const t = await leerTexto(req, max);
  try { const x: unknown = JSON.parse(t); return x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {}; } catch { return {}; }
}

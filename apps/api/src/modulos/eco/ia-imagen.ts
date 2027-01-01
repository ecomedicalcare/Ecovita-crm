import { imagenEcoSchema, proveedorIa, type FormaImagen, type ImagenEco } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { puede, type Quien } from '../agenda/comun';
import { cfgTexto } from '../acceso/config';
import { traducir } from '../pacs/ia/proveedor';
import { ajustesIa } from './ia-ajustes';
import { apartar, cerrar, fallar } from '../ia/uso';
import { topesEco } from './ia-uso';
import { tapar } from './tapar';

/**
 * eco-7b · Las imágenes de Eco. Claude no las crea: se piden a Gemini o a ChatGPT con su propia clave, aunque la conversación
 * sea con Claude. Precio por imagen de 1024 puntos en las listas de Google (dic-2026) y, para OpenAI, un estimado hacia arriba,
 * porque la publica por tokens. La imagen va a la pantalla y no se guarda en Ecognia.
 */
interface Pintor { k: 'gemini' | 'openai'; modelo: string; costo: number }
const PINTORES: readonly Pintor[] = [{ k: 'gemini', modelo: 'gemini-nano-banana-2.1', costo: 0.04 }, { k: 'openai', modelo: 'gpt-image-2.6-flare', costo: 0.06 }];
const MAX_BYTES = 12_000_000;

/** El proveedor elegido si sabe crear imágenes; si no, el que tenga clave (primero el más barato). */
export async function pintor(elegido: string): Promise<(Pintor & { clave: string; nombre: string }) | null> {
  const con = await Promise.all(PINTORES.map(async (p) => ({ ...p, nombre: proveedorIa(p.k).t, clave: (await cfgTexto(proveedorIa(p.k).clave, '')).trim() })));
  const hay = con.filter((p) => p.clave);
  return hay.find((p) => p.k === elegido) ?? hay[0] ?? null;
}

const ASPECTO: Record<FormaImagen, string> = { cuadrada: '1:1', horizontal: '3:2', vertical: '2:3' }, MEDIDA: Record<FormaImagen, string> = { cuadrada: '1024x1024', horizontal: '1536x1024', vertical: '1024x1536' };

async function pedir(nombre: 'gemini' | 'openai', url: string, cabeza: Record<string, string>, cuerpo: unknown): Promise<unknown> {
  const res = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(120_000), headers: { 'Content-Type': 'application/json', ...cabeza }, body: JSON.stringify(cuerpo) }).catch(() => null);
  if (!res) throw new HttpError(502, `No hubo conexión con ${proveedorIa(nombre).t}. Intenta de nuevo.`, 'ia_conexion');
  const j = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: string } };
  if (res.ok) return j;
  const msg = j.error?.message ?? `HTTP ${res.status}`;
  if (res.status === 400 && /safety|policy|moderation|blocked/i.test(`${msg} ${j.error?.code ?? ''}`)) throw new HttpError(422, 'La IA no quiso crear esa imagen. Prueba a describirla de otra forma.', 'ia_rechazo');
  throw traducir(nombre, msg, res.status);
}

/** Gemini devuelve pasos con bloques: se toma el último que sea una imagen. */
function hallar(j: unknown): { data: string; mime: string } | null {
  if (!j || typeof j !== 'object') return null;
  if (Array.isArray(j)) { for (const x of [...(j as unknown[])].reverse()) { const r = hallar(x); if (r) return r; } return null; }
  const o = j as Record<string, unknown>, mime = String(o.mime_type ?? o.mimeType ?? '');
  if (typeof o.data === 'string' && (o.type === 'image' || mime.startsWith('image/'))) return { data: o.data, mime };
  return hallar(Object.values(o).filter((v) => v && typeof v === 'object'));
}

async function pintar(p: { k: 'gemini' | 'openai'; modelo: string; clave: string }, descripcion: string, forma: FormaImagen): Promise<string> {
  let data = '';
  if (p.k === 'openai') {
    const j = (await pedir('openai', 'https://api.openai.com/v1/images/generations', { Authorization: `Bearer ${p.clave}` },
      { model: p.modelo, prompt: descripcion, size: MEDIDA[forma], quality: 'medium', output_format: 'jpeg', n: 1 })) as { data?: { b64_json?: string }[] };
    data = j.data?.[0]?.b64_json ?? '';
  } else {
    data = hallar(await pedir('gemini', 'https://generativelanguage.googleapis.com/v1beta/interactions', { 'x-goog-api-key': p.clave },
      { model: p.modelo, input: [{ type: 'text', text: descripcion }], response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: ASPECTO[forma], image_size: '1K' } }))?.data ?? '';
  }
  // El tipo sale de los primeros bytes, no de lo que diga el proveedor: nunca se pasa otra cosa que una imagen
  const mime = data.startsWith('/9j/') ? 'jpeg' : data.startsWith('iVBOR') ? 'png' : data.startsWith('UklGR') ? 'webp' : '';
  if (!mime || data.length > MAX_BYTES || !/^[A-Za-z0-9+/=]+$/.test(data)) throw new HttpError(502, 'La IA no devolvió una imagen. Prueba a describirla de otra forma.', 'ia_vacia');
  return `data:image/${mime};base64,${data}`;
}

export async function crearImagen(q: Quien, cuerpo: unknown): Promise<ImagenEco> {
  const i = imagenEcoSchema.parse(cuerpo);
  if (!puede(q, 'puede_eco_ia')) throw new HttpError(403, 'Tu usuario no tiene permiso para usar la IA de pago.', 'sin_permiso');
  const { a, c } = await ajustesIa(), p = a.activa && c.clave && a.imagenes ? await pintor(c.proveedor) : null;
  if (!p) throw new HttpError(409, 'Crear imágenes está apagado, o falta la clave de ChatGPT o de Gemini en Configuración › IA y APIs.', 'ia_apagada');
  // Un nombre tapado no aporta nada a un dibujo: se quita
  const { propios: [limpia], cuantos } = await tapar([i.descripcion]), pedido = limpia!.replace(/\[(?:nombre|número|correo) \d+\]/g, '').replace(/ {2,}/g, ' ').trim();
  const id = await apartar({ uid: q.uid, modulo: 'eco', proveedor: p.k, modelo: p.modelo, costo: p.costo, imagenes: 1, tapados: cuantos }, topesEco(a));
  try {
    const imagen = await pintar(p, pedido, i.forma);
    await cerrar(id, 'eco', a.tope_mes, { entrada: 0, salida: 0, costo: p.costo, busquedas: 0 });
    return { imagen };
  } catch (e) { await fallar(id, e); throw e; }
}

import { ECO_OIDO, type LoOido } from '@ecovita/shared';
import { env } from '@/lib/env';
import { HttpError } from '@/lib/http';
import type { Quien } from '../agenda/comun';
import { ajustesVoz, claveEleven } from './voz-ajustes';
import { apartarMs, cerrarMs } from './oido-uso';

/**
 * Micrófono de Eco (Carlos, 1-ene-2027) · Lo que dice la persona, en texto, con ElevenLabs. El audio pasa por aquí y se olvida: ni se
 * guarda ni se anota lo que dijo. La clave no sale del servidor. Si algo falla, la pantalla sigue con el dictado del navegador.
 */
const BYTES_MS = (ECO_OIDO.hz * 2) / 1000;

const MOTIVO: Record<number, [number, string, string]> = {
  401: [502, 'ElevenLabs no aceptó la clave, o la clave no permite convertir voz en texto.', 'voz_clave'],
  402: [502, 'A la cuenta de ElevenLabs no le queda saldo.', 'voz_saldo'],
  403: [502, 'La clave de ElevenLabs no permite convertir voz en texto.', 'voz_clave'],
  429: [503, 'ElevenLabs está ocupado. Intenta en un momento.', 'voz_ocupada'],
};

async function pedir(clave: string, audio: Buffer<ArrayBuffer>): Promise<string> {
  const f = new FormData();
  f.set('model_id', ECO_OIDO.modelo);
  f.set('language_code', 'es');
  f.set('file_format', 'pcm_s16le_16');
  f.set('tag_audio_events', 'false');
  f.set('timestamps_granularity', 'none');
  f.set('file', new Blob([audio], { type: 'application/octet-stream' }), 'voz.pcm');
  const r = await fetch(`${env().ELEVENLABS_BASE_URL}/v1/speech-to-text`, { method: 'POST', headers: { 'xi-api-key': clave }, body: f, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!r) throw new HttpError(502, 'No hubo conexión con ElevenLabs.', 'voz_conexion');
  // Sin créditos también responde 401: se distingue para no mandar a revisar una clave buena
  if (r.status === 401 && /quota_exceeded/.test(await r.text().catch(() => ''))) throw new HttpError(...MOTIVO[402]!);
  // Lo que respondió no se enseña ni se guarda: puede traer datos de la cuenta
  if (!r.ok) throw new HttpError(...(MOTIVO[r.status] ?? ([502, `ElevenLabs respondió con un error (${r.status}).`, 'voz_error'] as const)));
  const j = (await r.json().catch(() => null)) as { text?: unknown } | null;
  if (typeof j?.text !== 'string') throw new HttpError(502, 'ElevenLabs no devolvió un texto.', 'voz_vacia');
  return j.text.trim().slice(0, 2000);
}

export async function oir(q: Quien, req: Request): Promise<LoOido> {
  const max = ECO_OIDO.segundos * 1000 * BYTES_MS, grande = () => new HttpError(413, 'Hablaste mucho rato. Dilo en partes.', 'oido_largo');
  if (Number(req.headers.get('content-length') ?? 0) > max + 10_000) throw grande();
  const a = await ajustesVoz(), clave = a.oido && a.oido_motor === 'elevenlabs' ? await claveEleven() : '';
  if (!clave) throw new HttpError(409, 'ElevenLabs está apagado para el micrófono.', 'oido_apagado');
  const x = (await req.formData().catch(() => null))?.get('audio');
  if (!(x instanceof File)) throw new HttpError(422, 'Falta el audio.', 'audio');
  if (x.size > max) throw grande();
  const ms = Math.round(x.size / BYTES_MS);
  // Menos de una décima de segundo, o a medias: no es lo que graba la pantalla
  if (ms < 100 || x.size % 2) throw new HttpError(422, 'El audio no es válido.', 'audio');
  const id = await apartarMs(q.uid, ECO_OIDO.modelo, ms, a.oido_tope);
  try {
    const texto = await pedir(clave, Buffer.from(await x.arrayBuffer()));
    await cerrarMs(id, 'hecho');
    return { texto };
  } catch (e) {
    const c = e instanceof HttpError ? e.codigo ?? 'voz_error' : 'voz_error';
    await cerrarMs(id, c === 'voz_conexion' || c === 'voz_vacia' ? 'hecho' : 'fallo', c);
    throw e;
  }
}

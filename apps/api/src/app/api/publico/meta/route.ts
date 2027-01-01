import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { leerTexto } from '@/lib/cuerpo';
import { HttpError, resumenError } from '@/lib/http';
import { claveVerificar, cuentaDe, secretos } from '@/modulos/conversaciones/ajustes';
import { recibir } from '@/modulos/conversaciones/atender';
import { firmaValida, leerLote } from '@/modulos/conversaciones/webhook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const no = (status: number) => new NextResponse(null, { status });
/** Se comparan las huellas: siempre miden lo mismo, venga lo que venga. */
const huella = (x: string) => createHash('sha256').update(x).digest();
const igual = (a: string, b: string) => timingSafeEqual(huella(a), huella(b));
const MAX = 1_000_000;

/** GET /api/publico/meta — Meta comprueba la dirección con la clave de verificación del panel (eco-8b). */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams, clave = await claveVerificar(), reto = s.get('hub.challenge') ?? '';
  if (!clave || s.get('hub.mode') !== 'subscribe' || !/^\w{1,200}$/.test(reto) || !igual(s.get('hub.verify_token') ?? '', clave)) return no(403);
  return new NextResponse(reto, { headers: { 'Content-Type': 'text/plain' } });
}

/**
 * POST /api/publico/meta — mensajes de WhatsApp, Instagram y Messenger. Solo entra lo que Meta firmó con la clave secreta de la app. Se
 * guarda y se contesta 200 enseguida; la recepcionista atiende después. Con un 500, Meta lo vuelve a mandar.
 */
export async function POST(req: Request) {
  let crudo: string;
  try { crudo = await leerTexto(req, MAX); } catch (e) { return no(e instanceof HttpError ? e.status : 400); }
  if (!firmaValida(crudo, req.headers.get('x-hub-signature-256'), await secretos())) return no(403);
  let cuerpo: unknown;
  try { cuerpo = JSON.parse(crudo); } catch { return no(400); }
  try {
    const [wa, ig, ms] = await Promise.all([cuentaDe('whatsapp'), cuentaDe('instagram'), cuentaDe('messenger')]);
    await recibir(leerLote(cuerpo, { whatsapp: wa?.cuenta ?? null, instagram: !!ig, messenger: ms?.cuenta ?? null }));
    return no(200);
  } catch (e) {
    console.error('[meta]', resumenError(e));
    return no(500);
  }
}

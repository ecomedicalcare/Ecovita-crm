import { NextResponse } from 'next/server';
import { leerObjeto } from '@/lib/cuerpo';
import { responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { frenar, revisarOrigen } from '@/modulos/agenda/web/publico';
import { abrirDocHonorario } from '@/modulos/honorarios/liq-envio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const SIN_CACHE = {
  'Cache-Control': 'no-store, private',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
};

/**
 * Liquidación o comprobante de pago de honorarios por el enlace del correo (hon-3b2, como el volante de nom-4): sin sesión, con el código del enlace (`t`). Solo POST, para que
 * los revisores de enlaces de los correos no lo gasten al abrir la página; sirve una vez y vence en 7 días.
 * 10 intentos por IP cada 10 min.
 */
export async function POST(req: Request) {
  try {
    revisarOrigen(req);
    const p = peticionDe(req);
    await frenar('honorario', p.ip, 10, 600);
    const b = (await leerObjeto(req)) as { t?: unknown };
    return NextResponse.json(await abrirDocHonorario(String(b.t ?? ''), p), { headers: SIN_CACHE });
  } catch (e) {
    return responderError(e);
  }
}

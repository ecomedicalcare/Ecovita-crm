import { NextResponse } from 'next/server';
import { leerObjeto } from '@/lib/cuerpo';
import { HttpError, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { frenar, revisarOrigen, verificarHumano } from '@/modulos/agenda/web/publico';
import { dejarMensaje } from '@/modulos/recepcion/mensaje';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/publico/recepcion/mensaje — «Que me llamen» (eco-8). Verificación humana, campo trampa y 3 por IP cada 10 min, como la reserva. */
export async function POST(req: Request) {
  try {
    revisarOrigen(req);
    const { ip, ua } = peticionDe(req);
    await frenar('recepcion-msj', ip, 3, 600);
    const i = await leerObjeto(req);
    if (String(i.sitio_web ?? '')) throw new HttpError(400, 'Solicitud no válida.', 'trampa');
    await verificarHumano(i, req, ip);
    return NextResponse.json(await dejarMensaje(i, { ip, ua }), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return responderError(e); }
}

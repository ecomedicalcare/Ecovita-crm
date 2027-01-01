import { NextResponse } from 'next/server';
import { leerObjeto } from '@/lib/cuerpo';
import { HttpError, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { frenar, revisarOrigen, verificarHumano } from '@/modulos/agenda/web/publico';
import { reservarEnChat } from '@/modulos/recepcion/cita';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/publico/recepcion/cita — la cita que se termina dentro del chat de /reservar (ronda 5). Las mismas defensas y el mismo cupo por IP que la reserva. */
export async function POST(req: Request) {
  try {
    revisarOrigen(req);
    const { ip, ua } = peticionDe(req);
    await frenar('cita', ip, 5, 600);
    const i = await leerObjeto(req);
    if (String(i.sitio_web ?? '')) throw new HttpError(400, 'Solicitud no válida.', 'trampa');
    await verificarHumano(i, req, ip);
    return NextResponse.json(await reservarEnChat(i, ip, ua), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return responderError(e); }
}

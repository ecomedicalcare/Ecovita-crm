import { NextResponse } from 'next/server';
import { leerCon } from '@/lib/esquema';
import { HttpError, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { esperaWebSchema } from '@/modulos/agenda/web/esquemas';
import { esperaDesdeWeb } from '@/modulos/agenda/web/esperaWeb';
import { cors, frenar, revisarOrigen, verificarHumano } from '@/modulos/agenda/web/publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/publico/espera — «Avisarme si se libera un horario» desde /reservar (tanda L, 29-dic-2026). Sin sesión, con
 * las mismas defensas que la reserva: origen permitido, verificación humana, campo trampa y 3 envíos por IP cada 10 min.
 */
export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function POST(req: Request) {
  const h = cors(req);
  try {
    revisarOrigen(req);
    const { ip, ua } = peticionDe(req);
    await frenar('espera', ip, 3, 600);
    const i = await leerCon(req, esperaWebSchema);
    if (i.sitio_web) throw new HttpError(400, 'Solicitud no válida.', 'trampa');
    await verificarHumano(i, req, ip);
    return NextResponse.json(await esperaDesdeWeb(i, ip, ua), { headers: h });
  } catch (e) {
    const res = responderError(e);
    for (const [k, v] of Object.entries(h)) res.headers.set(k, v);
    return res;
  }
}

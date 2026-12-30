import { NextResponse } from 'next/server';
import { responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { cors, extrasDe, frenar, horasReserva } from '@/modulos/agenda/web/publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/publico/cita/horas?fecha=AAAA-MM-DD&item=ID — horas de un día para la reserva pública (lim-3). Solo la hora y
 * si está libre: nunca nombres, médicos ni estudios de otras citas. 60 consultas por IP cada 10 min.
 */
export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function GET(req: Request) {
  try {
    await frenar('horas', peticionDe(req).ip, 60, 600);
    const s = new URL(req.url).searchParams;
    return NextResponse.json(await horasReserva(s.get('fecha') ?? '', Number(s.get('item')) || 0, extrasDe(s.get('mas'))), { headers: { ...cors(req), 'Cache-Control': 'no-store' } });
  } catch (e) { return responderError(e); }
}

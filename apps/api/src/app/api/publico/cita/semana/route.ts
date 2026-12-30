import { NextResponse } from 'next/server';
import { responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { cors, extrasDe, frenar, semanaReserva } from '@/modulos/agenda/web/publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/publico/cita/semana?desde=AAAA-MM-DD&item=ID — res-2: cuántas horas libres tiene cada día de una semana y la
 * primera, para la reserva pública. Solo números y horas, nunca de quién son las citas. 30 consultas por IP cada 10 min.
 */
export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function GET(req: Request) {
  try {
    await frenar('semana', peticionDe(req).ip, 30, 600);
    const s = new URL(req.url).searchParams;
    return NextResponse.json(await semanaReserva(s.get('desde') ?? '', Number(s.get('item')) || 0, extrasDe(s.get('mas'))), { headers: { ...cors(req), 'Cache-Control': 'no-store' } });
  } catch (e) { return responderError(e); }
}

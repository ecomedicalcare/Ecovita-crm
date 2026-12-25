import { NextResponse } from 'next/server';
import { responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { frenar } from '@/modulos/agenda/web/publico';
import { horasMiCita } from '@/modulos/agenda/web/miCita';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/publico/mi-cita/horas?c=…&fecha=AAAA-MM-DD — horas para mover la cita del enlace (lim-3b): solo la hora y si
 * está libre u ocupada, nunca de quién. 60 consultas por IP cada 10 min.
 */
export async function GET(req: Request) {
  try {
    await frenar('mi-cita-horas', peticionDe(req).ip, 60, 600);
    const s = new URL(req.url).searchParams;
    return NextResponse.json(await horasMiCita(s.get('c') ?? '', s.get('fecha') ?? ''), { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
  } catch (e) { return responderError(e); }
}

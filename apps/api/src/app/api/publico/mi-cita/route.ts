import { NextResponse } from 'next/server';
import { leerObjeto } from '@/lib/cuerpo';
import { responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { frenar, revisarOrigen } from '@/modulos/agenda/web/publico';
import { leerMiCita } from '@/modulos/agenda/web/miCita';
import { accionMiCita } from '@/modulos/agenda/web/miCitaAcciones';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const SIN_CACHE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };

/**
 * «Mi cita» (lim-3b): sin sesión, con el código firmado del enlace del correo (`c`). GET da la cita (primer nombre,
 * servicio, día, hora y estado); POST la cancela o la cambia de día y hora. 30 consultas y 10 cambios por IP cada 10 min.
 */
export async function GET(req: Request) {
  try {
    await frenar('mi-cita', peticionDe(req).ip, 30, 600);
    return NextResponse.json(await leerMiCita(new URL(req.url).searchParams.get('c') ?? ''), { headers: SIN_CACHE });
  } catch (e) { return responderError(e); }
}

export async function POST(req: Request) {
  try {
    revisarOrigen(req);
    const p = peticionDe(req);
    await frenar('mi-cita-cambio', p.ip, 10, 600);
    return NextResponse.json(await accionMiCita(await leerObjeto(req), p.ip, p.ua), { headers: SIN_CACHE });
  } catch (e) { return responderError(e); }
}

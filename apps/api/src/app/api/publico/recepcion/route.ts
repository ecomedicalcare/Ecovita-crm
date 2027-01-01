import { NextResponse } from 'next/server';
import { leerObjeto } from '@/lib/cuerpo';
import { responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { frenar, revisarOrigen } from '@/modulos/agenda/web/publico';
import { responder } from '@/modulos/recepcion/responder';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/publico/recepcion — una pregunta a la recepcionista en línea (eco-8). Sin sesión: contesta con el
 * catálogo, el horario y las horas libres, nunca con datos de pacientes ni de citas. 40 preguntas por IP cada 10 min; si la IA está
 * encendida, interpreta hasta 15 de ellas (ronda 4), con su tope al mes.
 */
export async function POST(req: Request) {
  try {
    revisarOrigen(req);
    const { ip } = peticionDe(req);
    await frenar('recepcion', ip, 40, 600);
    return NextResponse.json(await responder(await leerObjeto(req), ip), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return responderError(e); }
}

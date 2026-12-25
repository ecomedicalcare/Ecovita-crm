import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { HttpError, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { reservarDesdeWeb } from '@/modulos/agenda/web/reserva';
import { configReserva, cors, frenar, revisarOrigen, verificarHumano } from '@/modulos/agenda/web/publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/publico/cita — reserva pública (lim-3): la página /reservar de Ecognia y el formulario de la página web de la
 * clínica (con el script `reservar.js`). Sin sesión: verificación humana con las claves del login, solo Ecognia y los
 * dominios de WEB_RESERVA_ORIGENES, 5 envíos por IP cada 10 min y un campo trampa para robots. Acepta formulario o JSON;
 * un formulario normal con WEB_RESERVA_EXITO se redirige a esa página con ?id=…; si no, responde JSON.
 * GET devuelve lo que /reservar necesita para empezar: servicios, verificación, días permitidos y la clínica.
 */
function formAObjeto(f: FormData) {
  const o: Record<string, unknown> = {};
  f.forEach((v, k) => { o[k] = v; });
  return o;
}

export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function GET(req: Request) {
  try { return NextResponse.json(await configReserva(), { headers: { ...cors(req), 'Cache-Control': 'public, max-age=300' } }); }
  catch (e) { return responderError(e); }
}

export async function POST(req: Request) {
  const h = cors(req);
  const formulario = !(req.headers.get('content-type') ?? '').includes('json');
  const quiereJson = !formulario || (req.headers.get('accept') ?? '').includes('json');
  try {
    revisarOrigen(req);
    const { ip, ua } = peticionDe(req);
    await frenar('cita', ip, 5, 600);
    const i: Record<string, unknown> = formulario ? formAObjeto(await req.formData()) : ((await req.json().catch(() => ({}))) as Record<string, unknown>);
    if (String(i.sitio_web ?? '')) throw new HttpError(400, 'Solicitud no válida.', 'trampa'); // campo trampa para robots
    const img = i.imagen;
    if (img instanceof File && img.size > 0) // la receta adjunta en el formulario de la web: no se guarda, se pide al confirmar
      i.mensaje = `${String(i.mensaje ?? '')}\n[Adjuntó una imagen de la receta en la web: pídasela al confirmar]`.trim();
    await verificarHumano(i, req, ip);
    const r = await reservarDesdeWeb(i, ip, ua);
    const exito = env().WEB_RESERVA_EXITO;
    if (!quiereJson && exito) return NextResponse.redirect(`${exito}${exito.includes('?') ? '&' : '?'}id=${r.id}`, { status: 303, headers: h });
    return NextResponse.json(r, { headers: h });
  } catch (e) {
    const res = responderError(e);
    for (const [k, v] of Object.entries(h)) res.headers.set(k, v);
    return res;
  }
}

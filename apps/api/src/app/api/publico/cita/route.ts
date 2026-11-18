import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { permitir } from '@/lib/limites';
import { HttpError, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { reservarDesdeWeb, serviciosWeb } from '@/modulos/agenda/web/reserva';

export const runtime = 'nodejs';

/**
 * POST /api/publico/cita — reserva desde la página web de la clínica (= php/procesar-cita.php). Sin sesión: exige la
 * verificación reCAPTCHA (g-recaptcha-response), solo acepta los dominios de WEB_RESERVA_ORIGENES y limita a 5 envíos
 * por IP cada 10 min. Acepta formulario o JSON. Con formulario normal y WEB_RESERVA_EXITO, redirige a esa página con
 * ?id=… (como el CRM); si no, responde JSON. GET devuelve los servicios para el selector de la web.
 */
const origenes = () => env().WEB_RESERVA_ORIGENES.split(',').map((x) => x.trim().replace(/\/$/, '')).filter(Boolean);
function cors(req: Request): Record<string, string> {
  const o = req.headers.get('origin') ?? '';
  return origenes().includes(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};
}
/** Formulario → objeto (sin depender de los tipos DOM del iterador). */
function formAObjeto(f: FormData) {
  const o: Record<string, unknown> = {};
  f.forEach((v, k) => { o[k] = v; });
  return o;
}
/** 5 reservas cada 10 minutos por IP, compartido por todos los procesos (seguridad.limites, auditoría H-10). */
async function frenar(ip: string) {
  if (!(await permitir(`cita:${ip}`, 5, 600))) throw new HttpError(429, 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.', 'limite');
}
async function humano(token: string, ip: string) {
  const secreto = env().RECAPTCHA_SECRET_KEY;
  if (!secreto) throw new HttpError(503, 'Las reservas web no están configuradas (falta la clave de reCAPTCHA).', 'sin_config');
  if (!token) throw new HttpError(400, 'Por favor completa la verificación reCAPTCHA.', 'captcha');
  const r = await fetch('https://www.google.com/recaptcha/api/siteverify', { method: 'POST', body: new URLSearchParams({ secret: secreto, response: token, remoteip: ip }), signal: AbortSignal.timeout(8000) })
    .then((x) => x.json() as Promise<{ success?: boolean }>).catch(() => ({ success: false }));
  if (!r.success) throw new HttpError(400, 'La verificación de reCAPTCHA ha fallado. Por favor, inténtalo de nuevo.', 'captcha');
}

export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function GET(req: Request) {
  try { return NextResponse.json({ servicios: await serviciosWeb() }, { headers: { ...cors(req), 'Cache-Control': 'public, max-age=300' } }); }
  catch (e) { return responderError(e); }
}

export async function POST(req: Request) {
  const h = cors(req);
  const formulario = !(req.headers.get('content-type') ?? '').includes('json');
  const quiereJson = !formulario || (req.headers.get('accept') ?? '').includes('json');
  try {
    const o = req.headers.get('origin');
    if (o && !origenes().includes(o)) throw new HttpError(403, 'Origen no permitido.', 'origen');
    const { ip, ua } = peticionDe(req);
    await frenar(ip);
    const i: Record<string, unknown> = formulario ? formAObjeto(await req.formData()) : ((await req.json().catch(() => ({}))) as Record<string, unknown>);
    if (String(i.sitio_web ?? '')) throw new HttpError(400, 'Solicitud no válida.', 'trampa'); // campo trampa para robots
    const img = i.imagen;
    if (img instanceof File && img.size > 0) // la receta adjunta: Ecognia aún no guarda archivos (llega con el módulo de Archivos)
      i.mensaje = `${String(i.mensaje ?? '')}\n[Adjuntó una imagen de la receta en la web: pídasela al confirmar]`.trim();
    await humano(String(i['g-recaptcha-response'] ?? ''), ip);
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

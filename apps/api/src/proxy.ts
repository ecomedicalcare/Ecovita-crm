import { NextResponse, type NextRequest } from 'next/server';

/**
 * CORS para la web (SPA) cuando vive en otro origen (p. ej. crm.dominio → api.dominio).
 * Next 16 lo llama «proxy» y corre en Node (antes middleware, en edge): igual, aquí no se toca la base de datos ni se valida el JWT.
 */
const origenes = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

/**
 * Tope del cuerpo de una petición (auditoría H-11): la más grande legítima es una imagen de PACS, una importación del
 * Vademécum o una firma (15 MB). El collage a 300 ppp puede pesar más: su ruta admite 60 MB. pacs-e1: Next corta en
 * silencio lo que pase de `proxyClientMaxBodySize` (next.config.ts, 60 MB); por eso los dos topes van juntos.
 */
const MAX_CUERPO = 15 * 1024 * 1024, MAX_COLLAGE = 60 * 1024 * 1024;

/**
 * SEG-L-002 (auditoría 27-dic-2026): una página ajena podía mandar un formulario `text/plain` a /api/auth/login y dejar
 * a la víctima dentro con la cuenta del atacante (login CSRF). Ninguna escritura de la API se acepta desde otro sitio:
 * se rechaza si el navegador dice «cross-site» o si el Origin no es este mismo sitio ni uno de CORS_ORIGINS. Quedan
 * fuera /api/publico (reservas de la página web, con su propio CORS) y los relojes (/api/reloj, no son navegadores).
 */
const LIBRES = ['/api/publico/', '/api/reloj/'];
function deOtroSitio(req: NextRequest): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return false;
  if (LIBRES.some((r) => req.nextUrl.pathname.startsWith(r))) return false;
  const origen = req.headers.get('origin');
  if (origen && origen !== 'null') {
    if (origenes.includes(origen)) return false;
    try { return new URL(origen).host !== (req.headers.get('host') ?? req.nextUrl.host); } catch { return true; }
  }
  if (origen === 'null') return true;
  return req.headers.get('sec-fetch-site') === 'cross-site';
}

/** Lo que el login y sus pasos aceptan: JSON. Un formulario de otro sitio no puede mandar JSON sin pasar por CORS. */
const SOLO_JSON = /^\/api\/auth\/(login|2fa|llave|registro|recuperar|restablecer|cambiar-contrasena|verificar-correo|acceso)\b/;

export function proxy(req: NextRequest) {
  if (deOtroSitio(req)) return NextResponse.json({ error: 'Esta acción solo se puede hacer desde Ecognia.', codigo: 'otro_sitio' }, { status: 403 });
  if (req.method === 'POST' && SOLO_JSON.test(req.nextUrl.pathname) && !(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return NextResponse.json({ error: 'Formato no admitido.', codigo: 'formato' }, { status: 415 });
  }
  const largo = Number(req.headers.get('content-length') ?? 0);
  const tope = req.nextUrl.pathname === '/api/pacs/collage' ? MAX_COLLAGE : MAX_CUERPO;
  if (largo > tope) return NextResponse.json({ error: `El archivo pasa de ${tope / 1048576} MB, lo máximo que admite Ecognia.`, codigo: 'muy_grande' }, { status: 413 });
  // Rutas públicas (reservas de la página web): su CORS lo decide la propia ruta con WEB_RESERVA_ORIGENES
  if (req.nextUrl.pathname.startsWith('/api/publico/')) return NextResponse.next();
  const origen = req.headers.get('origin');
  const permitido = origen && origenes.includes(origen) ? origen : null;

  const res =
    req.method === 'OPTIONS' ? new NextResponse(null, { status: 204 }) : NextResponse.next();
  // SEG-C-002: lo que la API responde no se guarda en ninguna caché (navegador, proxy ni CDN) salvo que la ruta diga
  // otra cosa (imágenes privadas, páginas públicas): el Cache-Control de la ruta pisa este. SEG-C-007: Vary siempre.
  res.headers.set('Cache-Control', 'no-store, private');
  res.headers.set('Vary', 'Origin');

  if (permitido) {
    res.headers.set('Access-Control-Allow-Origin', permitido);
    res.headers.set('Access-Control-Allow-Credentials', 'true');
    res.headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.headers.set('Access-Control-Allow-Headers', 'Authorization,Content-Type,Idempotency-Key,X-Confirmacion');
    res.headers.set('Access-Control-Max-Age', '600');
  }
  return res;
}

export const config = { matcher: '/api/:path*' };

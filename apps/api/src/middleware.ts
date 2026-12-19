import { NextResponse, type NextRequest } from 'next/server';

/**
 * CORS para la web (SPA) cuando vive en otro origen (p. ej. crm.dominio → api.dominio).
 * Corre en el runtime edge: aquí no se toca la base de datos ni se valida el JWT.
 */
const origenes = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

/**
 * Tope del cuerpo de una petición (auditoría H-11): la más grande legítima es una imagen de PACS, una importación del
 * Vademécum o una firma (15 MB). El collage a 300 ppp puede pesar más: su ruta admite 60 MB. pacs-e1: Next corta en
 * silencio lo que pase de `middlewareClientMaxBodySize` (next.config.ts, 60 MB); por eso los dos topes van juntos.
 */
const MAX_CUERPO = 15 * 1024 * 1024, MAX_COLLAGE = 60 * 1024 * 1024;

export function middleware(req: NextRequest) {
  const largo = Number(req.headers.get('content-length') ?? 0);
  const tope = req.nextUrl.pathname === '/api/pacs/collage' ? MAX_COLLAGE : MAX_CUERPO;
  if (largo > tope) return NextResponse.json({ error: `El archivo pasa de ${tope / 1048576} MB, lo máximo que admite Ecognia.`, codigo: 'muy_grande' }, { status: 413 });
  // Rutas públicas (reservas de la página web): su CORS lo decide la propia ruta con WEB_RESERVA_ORIGENES
  if (req.nextUrl.pathname.startsWith('/api/publico/')) return NextResponse.next();
  const origen = req.headers.get('origin');
  const permitido = origen && origenes.includes(origen) ? origen : null;

  const res =
    req.method === 'OPTIONS' ? new NextResponse(null, { status: 204 }) : NextResponse.next();

  if (permitido) {
    res.headers.set('Access-Control-Allow-Origin', permitido);
    res.headers.set('Access-Control-Allow-Credentials', 'true');
    res.headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.headers.set('Access-Control-Allow-Headers', 'Authorization,Content-Type,Idempotency-Key');
    res.headers.set('Access-Control-Max-Age', '600');
    res.headers.set('Vary', 'Origin');
  }
  return res;
}

export const config = { matcher: '/api/:path*' };

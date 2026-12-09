import { NextResponse, type NextRequest } from 'next/server';

/**
 * CORS para la web (SPA) cuando vive en otro origen (p. ej. crm.dominio → api.dominio).
 * Corre en el runtime edge: aquí no se toca la base de datos ni se valida el JWT.
 */
const origenes = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

/** Tope del cuerpo de una petición (auditoría H-11): la más grande legítima es una importación del Vademécum o una firma. */
const MAX_CUERPO = 15 * 1024 * 1024;

export function middleware(req: NextRequest) {
  const largo = Number(req.headers.get('content-length') ?? 0);
  if (largo > MAX_CUERPO) return NextResponse.json({ error: 'La solicitud es demasiado grande.', codigo: 'muy_grande' }, { status: 413 });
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

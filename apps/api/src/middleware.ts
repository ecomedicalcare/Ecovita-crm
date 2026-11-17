import { NextResponse, type NextRequest } from 'next/server';

/**
 * CORS para la web (SPA) cuando vive en otro origen (p. ej. crm.dominio → api.dominio).
 * Corre en el runtime edge: aquí no se toca la base de datos ni se valida el JWT.
 */
const origenes = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export function middleware(req: NextRequest) {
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
    res.headers.set('Access-Control-Allow-Headers', 'Authorization,Content-Type');
    res.headers.set('Access-Control-Max-Age', '600');
    res.headers.set('Vary', 'Origin');
  }
  return res;
}

export const config = { matcher: '/api/:path*' };

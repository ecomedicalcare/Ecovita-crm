import { ipDe } from '@/lib/http';
import type { Peticion } from './registro';

/** IP y navegador de la petición (seg_ip + HTTP_USER_AGENT del CRM). */
export const peticionDe = (req: Request): Peticion => ({
  ip: ipDe(req) ?? '0.0.0.0',
  ua: (req.headers.get('user-agent') ?? '').slice(0, 1000),
});

/** Dominio de la página (para comprobar que la marca de la verificación humana es de este sitio). */
export const hostDe = (req: Request) => req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '';

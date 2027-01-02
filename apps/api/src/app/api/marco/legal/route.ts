import { conAuth } from '@/lib/auth/guard';
import { leerCon } from '@/lib/esquema';
import { ipDe, json } from '@/lib/http';
import { legalSchema } from '@/modulos/marco/esquemas';
import { anotarLegal, estadoLegal } from '@/modulos/marco/legal';

export const runtime = 'nodejs';

/** GET /api/marco/legal — si el usuario ya aceptó los Términos y vio el aviso de cookies vigentes. */
export const GET = conAuth(null, async (_req, { usuarioId }) => json(await estadoLegal(usuarioId)), { conPasosPendientes: '2fa' });

/** POST /api/marco/legal — { documento: 'terminos' | 'cookies', version } del usuario conectado; queda en la bitácora. */
export const POST = conAuth(null, async (req, { usuarioId }) => {
  const cuerpo = await leerCon(req, legalSchema);
  const p = { ip: ipDe(req) ?? '', ua: req.headers.get('user-agent') ?? '' };
  return json(await anotarLegal(usuarioId, cuerpo, p));
}, { conPasosPendientes: '2fa' });

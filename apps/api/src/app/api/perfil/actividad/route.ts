import { json } from '@/lib/http';
import { actividad } from '@/modulos/perfil/actividad';
import { rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** GET /api/perfil/actividad — «Rendimiento» de los últimos 30 días. */
export const GET = rutaPerfil(async (_req, { usuarioId }) => json(await actividad(usuarioId), { headers: { 'Cache-Control': 'no-store, private' } }));

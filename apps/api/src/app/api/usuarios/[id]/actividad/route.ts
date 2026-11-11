import { json } from '@/lib/http';
import { actividad } from '@/modulos/perfil/actividad';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';

export const runtime = 'nodejs';

/** GET /api/usuarios/:id/actividad — su «Rendimiento» de los últimos 30 días. */
export const GET = rutaAdmin(async (_req, { id }) => json(await actividad(id), { headers: { 'Cache-Control': 'no-store, private' } }));

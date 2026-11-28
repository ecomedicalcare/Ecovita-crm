import { json } from '@/lib/http';
import { cuerpo } from '@/modulos/perfil/ruta';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';
import { guardarPanelDe, leerPanelDe } from '@/modulos/tablero/panel';

export const runtime = 'nodejs';

/** GET /api/usuarios/:id/panel — Gestionar usuario › «Panel principal»: su vista, si puede personalizar y sus permisos (dash-5). */
export const GET = rutaAdmin(async (_req, { id }) => json(await leerPanelDe(id), { headers: { 'Cache-Control': 'no-store, private' } }));

/** PUT /api/usuarios/:id/panel {vista|null, personalizar} o {restablecer: true} — queda en la bitácora. */
export const PUT = rutaAdmin(async (req, { usuarioId, id, p }) => json(await guardarPanelDe(usuarioId, id, (await cuerpo(req)) as Record<string, unknown>, p)));

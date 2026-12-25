import { json } from '@/lib/http';
import { cuerpo } from '@/modulos/perfil/ruta';
import { soloSuperadmin } from '@/modulos/perfil/rutaAdmin';
import { guardarPanelRol, panelesPorRol } from '@/modulos/tablero/panel';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };

/** GET /api/usuarios/paneles — «Paneles por rol» (con-6): las tarjetas de cada perfil; null = todas. */
export const GET = soloSuperadmin(async () => json(await panelesPorRol(), SIN_CACHE));

/** PUT /api/usuarios/paneles {perfil, otorgadas|null} — queda en la bitácora. */
export const PUT = soloSuperadmin(async (req, { usuarioId, p }) => json(await guardarPanelRol(usuarioId, await cuerpo(req), p), SIN_CACHE));

import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { tienePermiso } from '@ecovita/shared';
import { guardarMiPanel } from '@/modulos/tablero/panel';

export const runtime = 'nodejs';

/** PUT /api/dashboard/mi-panel {orden, ocultas, fijados} — «Mi panel» del propio usuario (dash-6). */
export const PUT = conAuth('puede_ver_dashboard', async (req, ctx) => {
  const r = await guardarMiPanel(ctx.usuarioId, tienePermiso(ctx.claims.permisos, ctx.claims.rol, 'puede_personalizar_dashboard'), await req.json().catch(() => ({})));
  if (!r.ok) throw new HttpError(403, r.error, 'sin_permiso');
  return json(r);
});

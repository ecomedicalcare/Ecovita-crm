import { conAuth } from '@/lib/auth/guard';
import { leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { preferenciasSchema } from '@/modulos/preferencias/esquemas';
import { guardarPreferencias, leerPreferencias } from '@/modulos/preferencias/servicio';

export const runtime = 'nodejs';

/** GET /api/preferencias — las del usuario conectado. */
export const GET = conAuth(null, async (_req, { usuarioId }) => json({ prefs: await leerPreferencias(usuarioId) }), { conPasosPendientes: '2fa' });

/** PUT /api/preferencias — guarda las del usuario conectado (accion=guardar). Cada usuario solo escribe las suyas. */
export const PUT = conAuth(null, async (req, { usuarioId }) => {
  const { prefs } = await leerCon(req, preferenciasSchema, 60_000);
  return json({ prefs: await guardarPreferencias(usuarioId, prefs) });
}, { conPasosPendientes: '2fa' });

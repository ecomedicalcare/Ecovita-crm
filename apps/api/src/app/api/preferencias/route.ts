import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { guardarPreferencias, leerPreferencias } from '@/modulos/preferencias/servicio';

export const runtime = 'nodejs';

/** GET /api/preferencias — las del usuario conectado (preferencias-actions.php?accion=obtener). */
export const GET = conAuth(null, async (_req, { usuarioId }) => json({ prefs: await leerPreferencias(usuarioId) }), { conPasosPendientes: '2fa' });

/** PUT /api/preferencias — guarda las del usuario conectado (accion=guardar). Cada usuario solo escribe las suyas. */
export const PUT = conAuth(null, async (req, { usuarioId }) => {
  const cuerpo = (await req.json().catch(() => ({}))) as { prefs?: unknown };
  return json({ prefs: await guardarPreferencias(usuarioId, cuerpo.prefs) });
}, { conPasosPendientes: '2fa' });

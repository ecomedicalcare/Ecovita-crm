import { uno } from '@/lib/pg';
import { json } from '@/lib/http';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';
import { seguridadExtra } from '@/modulos/perfil/sesiones';

export const runtime = 'nodejs';

/** GET /api/usuarios/:id/seguridad — sus sesiones, dispositivos de confianza, intentos fallidos y reglas. */
export const GET = rutaAdmin(async (_req, { id }) => {
  const u = await uno<{ rol: string }>('SELECT rol FROM seguridad.usuarios WHERE id = :id', { id });
  return json(await seguridadExtra(id, u?.rol ?? ''), { headers: { 'Cache-Control': 'no-store, private' } });
});

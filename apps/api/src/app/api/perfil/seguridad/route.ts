import { json } from '@/lib/http';
import { rutaPerfil } from '@/modulos/perfil/ruta';
import { seguridadExtra } from '@/modulos/perfil/sesiones';

export const runtime = 'nodejs';

/** GET /api/perfil/seguridad — sesiones (CRM y Ecognia), dispositivos de confianza, intentos fallidos y reglas. */
export const GET = rutaPerfil(async (_req, { usuarioId, claims, familia }) =>
  json(await seguridadExtra(usuarioId, claims.rol, familia), { headers: { 'Cache-Control': 'no-store, private' } }),
);

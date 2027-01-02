import { leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { borrarCookieRefresh } from '@/lib/auth/sesion';
import { confirmarSchema } from '@/modulos/acceso/esquemas';
import { firmarConfirmacion } from '@/modulos/acceso/confirmacion';
import { fallo, verificarActual } from '@/modulos/perfil/actual';
import { rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** POST /api/perfil/confirmar {password}: el pase de 10 minutos para las acciones delicadas (acceso/confirmacion.ts). */
export const POST = rutaPerfil(async (req, { usuarioId, familia, p }) => {
  const v = await verificarActual(usuarioId, (await leerCon(req, confirmarSchema)).password, p);
  if (v === 'ok') return json({ success: true, pase: await firmarConfirmacion(usuarioId, familia ?? '') }, { headers: { 'Cache-Control': 'no-store' } });
  if (v === 'bloqueada') await borrarCookieRefresh();
  return json(fallo(v, 'Contraseña incorrecta.'));
});

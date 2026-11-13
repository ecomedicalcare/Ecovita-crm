import { moverPapeleraSchema } from '@ecovita/shared';
import { json } from '@/lib/http';
import { cuerpo } from '@/modulos/perfil/ruta';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';
import { moverPapelera } from '@/modulos/usuarios/papelera';

export const runtime = 'nodejs';

/** POST /api/usuarios/:id/papelera {motivo} — mover a la papelera (mover_papelera). */
export const POST = rutaAdmin(async (req, { usuarioId, id, p }) => {
  const d = moverPapeleraSchema.safeParse(await cuerpo(req));
  if (!d.success) return json({ success: false, error: 'El motivo admite hasta 255 caracteres.' });
  return json(await moverPapelera(usuarioId, id, d.data.motivo, p));
});

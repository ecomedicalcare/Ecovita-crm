import { TOPE_IMAGEN, imagenSchema, leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { cambiarImagen } from '@/modulos/perfil/foto';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';

export const runtime = 'nodejs';

/** PUT /api/usuarios/:id/foto { b64 } — foto de otra cuenta (solo superadmin; b64 vacío = quitarla). lim-5. */
export const PUT = rutaAdmin(async (req, { usuarioId, id, p }) =>
  json(await cambiarImagen(usuarioId, 'usuario_foto', id, (await leerCon(req, imagenSchema, TOPE_IMAGEN)).b64, 'usuarios', 'Usuario', p)));

import { TOPE_IMAGEN, imagenSchema, leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { cambiarImagen } from '@/modulos/perfil/foto';
import { rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** PUT /api/perfil/foto { b64 } — tu propia foto (b64 vacío = quitarla). lim-5. */
export const PUT = rutaPerfil(async (req, { usuarioId, p }) =>
  json(await cambiarImagen(usuarioId, 'usuario_foto', usuarioId, (await leerCon(req, imagenSchema, TOPE_IMAGEN)).b64, 'perfil', 'Usuario', p)));

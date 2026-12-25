import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exigirEditar } from '@/modulos/medicos/acceso';
import { idDe, quien } from '@/modulos/medicos/rutas';
import { cambiarImagen } from '@/modulos/perfil/foto';

export const runtime = 'nodejs';

const TIPOS = { foto: 'medico_foto', firma: 'medico_firma', sello: 'medico_sello' } as const;

/** PUT /api/medicos/:id/imagen { tipo: foto|firma|sello, b64 } — subir o quitar (b64 vacío). Quien edita al médico. lim-5. */
export const PUT = conAuth<{ id: string }>(null, async (req, ctx, prm) => {
  const b = (await req.json().catch(() => ({}))) as { tipo?: unknown; b64?: unknown };
  const que = TIPOS[String(b.tipo) as keyof typeof TIPOS];
  if (!que) throw new HttpError(422, 'Tipo de imagen no válido.', 'tipo');
  const id = idDe(prm.id);
  await exigirEditar(quien(ctx), id);
  return json(await cambiarImagen(ctx.usuarioId, que, id, b.b64, 'medicos', 'Médico', peticionDe(req)));
});

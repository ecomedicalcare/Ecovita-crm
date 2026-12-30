import { idDe } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { abrir, cambiar, contestarPersona, listar } from '@/modulos/conversaciones/bandeja';
import { guardarRapidas, respuestasRapidas } from '@/modulos/conversaciones/rapidas';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/conversaciones/listar?ver=pendientes|todas&q=&pagina= y /abrir?id= y /rapidas — lo que escriben los pacientes por WhatsApp e Instagram (eco-8b). */
export const GET = conAuth<P>('puede_atender_conversaciones', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  if (accion === 'listar') return json(await listar(s), SIN_CACHE);
  if (accion === 'abrir') return json(await abrir(idDe(s.get('id'))), SIN_CACHE);
  if (accion === 'rapidas') return json(await respuestasRapidas({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});

/** POST /api/conversaciones/{contestar|tomar|devolver|atendida} — cada una queda en la bitácora. */
export const POST = conAuth<P>('puede_atender_conversaciones', async (req, ctx, { accion }) => {
  const i = (await req.json().catch(() => ({}))) as unknown, q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  if (accion === 'contestar') return json(await contestarPersona(q, i, p), SIN_CACHE);
  if (accion === 'rapidas') return json(await guardarRapidas(q, i, p), SIN_CACHE);
  if (accion === 'tomar' || accion === 'devolver' || accion === 'atendida') return json(await cambiar(q, accion, i, p), SIN_CACHE);
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});

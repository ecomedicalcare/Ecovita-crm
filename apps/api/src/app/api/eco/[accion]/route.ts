import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { peticionDe } from '@/modulos/acceso/peticion';
import { hacer } from '@/modulos/eco/acciones';
import { disponible, preguntarIa } from '@/modulos/eco/ia';
import { ajustar, marcarVisto, novedades } from '@/modulos/eco/novedades';
import { resumenEco } from '@/modulos/eco/resumen';
import { inicio, opinar, preguntar } from '@/modulos/eco/responder';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/eco/inicio?pagina=… — lo que Eco ofrece al abrir; GET /api/eco/resumen — el resultado de cada módulo que puede ver; GET /api/eco/novedades — lo que Eco dice por su cuenta. Cualquier usuario con sesión; cada tema revisa su permiso. */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  if (accion === 'resumen') return json(await resumenEco({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  if (accion === 'novedades') return json(await novedades({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  if (accion !== 'inicio') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  return json({ ...inicio(q, (new URL(req.url).searchParams.get('pagina') ?? '').slice(0, 200)), ia: await disponible(q) }, SIN_CACHE);
});

/** POST /api/eco/{preguntar|opinar|visto|ajustar|hacer|ia} — una pregunta (o un tema tocado), si la respuesta sirvió, un aviso ya visto y encender o apagar los avisos propios; `hacer` ejecuta lo que la persona ya aprobó con «Sí, hazlo» (o lo deshace), con los permisos de su módulo; `ia` manda la pregunta a la IA de pago (permiso puede_eco_ia, con tope). */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const i = (await req.json().catch(() => ({}))) as unknown, q = { uid: ctx.usuarioId, claims: ctx.claims };
  const w: Record<string, () => Promise<unknown>> = { preguntar: () => preguntar(q, i), opinar: () => opinar(q, i), visto: () => marcarVisto(q, i), ajustar: () => ajustar(q, i), hacer: () => hacer(q, i, peticionDe(req)), ia: () => preguntarIa(q, i) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  if (!(await permitir(`eco:${ctx.usuarioId}`, 30, 60))) throw new HttpError(429, 'Vas muy rápido. Espera un momento y pregunta otra vez.', 'limite');
  return json(await w[accion](), SIN_CACHE);
});

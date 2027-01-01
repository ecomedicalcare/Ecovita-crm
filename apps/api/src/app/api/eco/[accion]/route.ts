import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { peticionDe } from '@/modulos/acceso/peticion';
import { guardarMio, leerMio } from '@/modulos/eco/aspecto-ajustes';
import { hacer } from '@/modulos/eco/acciones';
import { preguntas } from '@/modulos/eco/catalogo';
import { disponible, preguntarEco, preguntarIa } from '@/modulos/eco/ia';
import { crearImagen } from '@/modulos/eco/ia-imagen';
import { leerMemoria } from '@/modulos/eco/memoria';
import { globo } from '@/modulos/eco/globo';
import { oir } from '@/modulos/eco/oido';
import { anotarRecorrido, misRecorridos } from '@/modulos/eco/recorridos';
import { ajustar, marcarVisto, novedades } from '@/modulos/eco/novedades';
import { resumenEco } from '@/modulos/eco/resumen';
import { inicio, opinar } from '@/modulos/eco/responder';
import { leerEnVoz, responderAudio } from '@/modulos/eco/voz';
import { identidad } from '@/modulos/eco/voz-ajustes';
import { centroDoc } from '@/modulos/pacientes/impresion/centro';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/eco/inicio?pagina=… — lo que Eco ofrece al abrir; GET /api/eco/resumen — el resultado de cada módulo que puede ver; GET /api/eco/novedades — lo que Eco dice por su cuenta; GET /api/eco/preguntas — todo lo que esta persona le puede preguntar; GET /api/eco/membrete — el logo y los datos de la clínica para el PDF que escribe la IA; GET /api/eco/identidad — el nombre, la voz y el lugar elegidos; GET /api/eco/mio — lo que esta persona cambió de Eco para sí; GET /api/eco/memoria — lo que Eco recuerda de esta persona (solo lo suyo); GET /api/eco/globo — los mensajes de su globito; GET /api/eco/recorridos — los que terminó, los obligatorios que le faltan y los textos de la clínica. Cualquier usuario con sesión; cada tema revisa su permiso. */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  if (accion === 'resumen') return json(await resumenEco({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  if (accion === 'novedades') return json(await novedades({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  if (accion === 'identidad') return json(await identidad(ctx.usuarioId), SIN_CACHE);
  if (accion === 'mio') return json(await leerMio({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  if (accion === 'memoria') return json(await leerMemoria({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  if (accion === 'globo') return json(await globo({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  if (accion === 'recorridos') return json(await misRecorridos({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  if (accion === 'preguntas') return json(await preguntas({ uid: ctx.usuarioId, claims: ctx.claims }), SIN_CACHE);
  if (accion === 'membrete') return json(await centroDoc(), SIN_CACHE);
  if (accion !== 'inicio') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  return json({ ...await inicio(q, (new URL(req.url).searchParams.get('pagina') ?? '').slice(0, 200)), ia: await disponible(q) }, SIN_CACHE);
});

/** POST /api/eco/{preguntar|opinar|visto|ajustar|mio|hacer|ia|imagen} — una pregunta (o un tema tocado), si la respuesta sirvió, un aviso ya visto y encender o apagar los avisos propios; `mio` guarda su voz, su globito y dónde ve la esfera; `hacer` ejecuta lo que la persona ya aprobó con «Sí, hazlo» (o lo deshace), con los permisos de su módulo; `ia` conversa con la IA de pago e `imagen` crea la que ella describió (permiso puede_eco_ia, con tope); `recorrido` anota por dónde va en uno, si lo terminó y si le sirvió; `voz` lee con ElevenLabs un paso de un recorrido o un texto firmado por la API; `oir` convierte en texto lo que dijo al micrófono, con ElevenLabs y con tope. */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  // Lo que se dijo al micrófono: es un audio, no JSON
  if (accion === 'oir') {
    if (!(await permitir(`eco-oir:${ctx.usuarioId}`, 20, 60))) throw new HttpError(429, 'Vas muy rápido. Espera un momento.', 'limite');
    return json(await oir({ uid: ctx.usuarioId, claims: ctx.claims }, req), SIN_CACHE);
  }
  const i = (await req.json().catch(() => ({}))) as unknown, q = { uid: ctx.usuarioId, claims: ctx.claims };
  // eco-9 · Un audio por frase: su propio límite, para que un recorrido narrado no gaste el de las preguntas
  if (accion === 'voz') {
    if (!(await permitir(`eco-voz:${ctx.usuarioId}`, 60, 60))) throw new HttpError(429, 'Vas muy rápido. Espera un momento.', 'limite');
    return responderAudio(await leerEnVoz(q, i));
  }
  // eco-11 · Por dónde va en un recorrido: pasa seguido y no debe gastar el límite de las preguntas
  if (accion === 'recorrido') {
    if (!(await permitir(`eco-recorrido:${ctx.usuarioId}`, 60, 60))) throw new HttpError(429, 'Vas muy rápido. Espera un momento.', 'limite');
    return json(await anotarRecorrido(q, i), SIN_CACHE);
  }
  const w: Record<string, () => Promise<unknown>> = { preguntar: () => preguntarEco(q, i), opinar: () => opinar(q, i), visto: () => marcarVisto(q, i), ajustar: () => ajustar(q, i), mio: () => guardarMio(q, i), hacer: () => hacer(q, i, peticionDe(req)), ia: () => preguntarIa(q, i), imagen: () => crearImagen(q, i) };
  if (!Object.hasOwn(w, accion)) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  // eco-13 · Hablando se pregunta más seguido, y contestar no cuesta: 60 por minuto. La IA de pago sigue en 30, aparte
  const pago = accion === 'ia' || accion === 'imagen';
  if (!(await permitir(`${pago ? 'eco-ia' : 'eco'}:${ctx.usuarioId}`, pago ? 30 : 60, 60))) throw new HttpError(429, 'Vas muy rápido. Espera un momento y pregunta otra vez.', 'limite');
  return json(await w[accion]!(), SIN_CACHE);
});

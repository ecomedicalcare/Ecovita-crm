import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { descartar, ensenar, leerAdmin, quitarFrase } from '@/modulos/eco/admin';
import { guardarAspecto } from '@/modulos/eco/aspecto-ajustes';
import { guardarGlobo, guardarMensaje, quitarMensaje } from '@/modulos/eco/globo-ajustes';
import { leerGlobo } from '@/modulos/eco/globo';
import { guardarGuia, leerGuias, probarGuia, quitarGuia } from '@/modulos/eco/guias';
import { guardarIa, leerIa } from '@/modulos/eco/ia-ajustes';
import { exportarRecorridos, leerRecorridos } from '@/modulos/eco/recorridos-panel';
import { guardarGeneral, guardarRecorrido } from '@/modulos/eco/recorridos-ajustes';
import { permitir } from '@/lib/limites';
import { probarVoz, responderAudio, vocesEleven } from '@/modulos/eco/voz';
import { guardarVoz, leerAspecto, leerVoz } from '@/modulos/eco/voz-ajustes';
import { reservaDisponible } from '@/modulos/agenda/web/publico';
import { guardarCanal, leerCanales } from '@/modulos/conversaciones/ajustes';
import { guardarBandeja, leerBandeja } from '@/modulos/conversaciones/panel';
import { pasarBanco, probarRecepcion } from '@/modulos/recepcion/probar';
import { descartarPregunta, guardarAjustes, guardarRespuesta, leerPanel, quitarRespuesta } from '@/modulos/recepcion/ajustes';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/eco/admin/panel — lo que Eco no supo contestar y lo que ya aprendió (solo superadministrador). GET /api/eco/admin/ia — la IA de pago: ajustes y lo gastado en el mes. GET /api/eco/admin/guias — las guías de trabajo que sigue la IA. GET /api/eco/admin/voz — nombre y voz. GET /api/eco/admin/globo — el globito, dónde vive Eco y los mensajes de la clínica. GET /api/eco/admin/recorridos — quién hizo cada recorrido y sus ajustes. GET /api/eco/admin/recepcion — la recepcionista en línea: ajustes, lo que atendió y sus respuestas. GET /api/eco/admin/aspecto — la esfera, el saludo y si cada quien puede cambiar lo suyo. GET /api/eco/admin/canales — WhatsApp e Instagram (eco-8b). GET /api/eco/admin/bandeja — la bandeja de Conversaciones (ronda 3). */
export const GET = conAuth<P>('puede_gestionar_usuarios', async (_req, ctx, { accion }) => {
  if (accion === 'ia') return json(await leerIa(), SIN_CACHE);
  if (accion === 'voz') return json(await leerVoz(), SIN_CACHE);
  if (accion === 'globo') return json(await leerGlobo(ctx.usuarioId), SIN_CACHE);
  if (accion === 'guias') return json(await leerGuias(), SIN_CACHE);
  if (accion === 'aspecto') return json(await leerAspecto(), SIN_CACHE);
  if (accion === 'recorridos') return json(await leerRecorridos(), SIN_CACHE);
  if (accion === 'recepcion') return json(await leerPanel(reservaDisponible()), SIN_CACHE);
  if (accion === 'bandeja') return json(await leerBandeja(), SIN_CACHE);
  if (accion === 'canales') return json(await leerCanales(), SIN_CACHE);
  if (accion !== 'panel') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await leerAdmin(), SIN_CACHE);
});

/** POST /api/eco/admin/{ensenar|descartar|quitar|ia|voz|globo|globo_mensaje|globo_quitar|guia|guia_quitar|guia_probar|recorridos|recorrido|recorridos_exportar|recepcion|recepcion_respuesta|recepcion_quitar|recepcion_descartar|recepcion_probar|recepcion_banco|canal|bandeja|aspecto} — cada una queda en la bitácora. «voces» trae las de la cuenta de ElevenLabs «recepcion_probar» y «recepcion_banco» prueban la recepcionista sin contar en sus cifras. «probar_voz» dice la frase de prueba y «guia_probar» dice si una pregunta activa una guía: no cambian nada, van por POST para que la clave no quede en la dirección. */
export const POST = conAuth<P>('puede_gestionar_usuarios', async (req, ctx, { accion }) => {
  const i = (await req.json().catch(() => ({}))) as unknown, q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  if (accion === 'probar_voz' || accion === 'voces') {
    if (!(await permitir(`eco-probar:${ctx.usuarioId}`, 20, 60))) throw new HttpError(429, 'Vas muy rápido. Espera un momento.', 'limite');
    return accion === 'voces' ? json(await vocesEleven(q, i), SIN_CACHE) : responderAudio(await probarVoz(q, i));
  }
  const w: Record<string, () => Promise<unknown>> = { ensenar: () => ensenar(q, i, p), descartar: () => descartar(q, i, p), quitar: () => quitarFrase(q, i, p), ia: () => guardarIa(q, i, p), voz: () => guardarVoz(q, i, p),
    globo: () => guardarGlobo(q, i, p), aspecto: () => guardarAspecto(q, i, p), globo_mensaje: () => guardarMensaje(q, i, p), globo_quitar: () => quitarMensaje(q, i, p), guia: () => guardarGuia(q, i, p), guia_quitar: () => quitarGuia(q, i, p), guia_probar: () => probarGuia(q, i),
    recorridos: () => guardarGeneral(q, i, p), recorrido: () => guardarRecorrido(q, i, p), recorridos_exportar: () => exportarRecorridos(q, p),
    recepcion: () => guardarAjustes(q, i, p), recepcion_respuesta: () => guardarRespuesta(q, i, p), recepcion_quitar: () => quitarRespuesta(q, i, p), recepcion_descartar: () => descartarPregunta(q, i, p), recepcion_probar: () => probarRecepcion(q, i), recepcion_banco: () => pasarBanco(q, p), canal: () => guardarCanal(q, i, p), bandeja: () => guardarBandeja(q, i, p) };
  if (!Object.hasOwn(w, accion)) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion]!(), SIN_CACHE);
});

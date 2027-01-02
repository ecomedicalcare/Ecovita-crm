import { idDe } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { exigirEsquema } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { idempotente } from '@/lib/idempotencia';
import { peticionDe } from '@/modulos/acceso/peticion';
import { asignar, cambiar, contestarPersona, etiquetar, mandarPlantilla, ponerNota, quitarNota } from '@/modulos/conversaciones/acciones';
import { abrir, listar } from '@/modulos/conversaciones/bandeja';
import { cambiarChatSchema, quitarNotaSchema, rapidasSchema } from '@/modulos/conversaciones/esquemas';
import { ficha } from '@/modulos/conversaciones/ficha';
import { resumir, sugerir } from '@/modulos/conversaciones/ia';
import { leerPlantillas } from '@/modulos/conversaciones/plantillas';
import { guardarRapidas, respuestasRapidas } from '@/modulos/conversaciones/rapidas';
import { semana } from '@/modulos/conversaciones/semana';
import { candidatas, separar, unir } from '@/modulos/conversaciones/unir';
import { novedades } from '@/modulos/conversaciones/vivo';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * GET /api/conversaciones/listar?ver=pendientes|mias|sin_asignar|todas&q=&canal=&etiqueta=&pagina=, /abrir?id=, /ficha?id=&con= (las unidas, 1-2), /candidatas?id=&q= (con cuáles se puede unir), /rapidas, /plantillas y
 * /semana — lo que escriben los pacientes por WhatsApp, Instagram y Messenger (eco-8b). /novedades?v= se queda abierta hasta 25 segundos y
 * contesta en cuanto algo cambia (ronda 3): no lleva datos.
 */
export const GET = conAuth<P>('puede_atender_conversaciones', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams, q = { uid: ctx.usuarioId, claims: ctx.claims };
  const r: Record<string, () => Promise<unknown>> = { listar: () => listar(q, s), abrir: () => abrir(q, idDe(s.get('id'))), ficha: () => ficha(q, idDe(s.get('id')), (s.get('con') ?? '').split('-').map(Number).filter(Boolean)), rapidas: () => respuestasRapidas(q), candidatas: () => candidatas(idDe(s.get('id')), s.get('q') ?? ''),
    plantillas: () => leerPlantillas(), semana: () => semana(), novedades: () => novedades((s.get('v') ?? '').slice(0, 60), req.signal) };
  if (!Object.hasOwn(r, accion)) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion]!(), SIN_CACHE);
});

/** POST /api/conversaciones/{contestar|plantilla|tomar|devolver|atendida|asignar|etiquetar|nota|nota_quitar|unir|separar|rapidas|sugerir|resumir} — cada una queda en la bitácora. */
export const POST = conAuth<P>('puede_atender_conversaciones', async (req, ctx, { accion }) => {
  const i = await leerObjeto(req, 300_000), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { contestar: () => contestarPersona(q, i, p), plantilla: () => mandarPlantilla(q, i, p), rapidas: () => guardarRapidas(q, exigirEsquema(rapidasSchema, i), p),
    tomar: () => cambiar(q, 'tomar', exigirEsquema(cambiarChatSchema, i), p), devolver: () => cambiar(q, 'devolver', exigirEsquema(cambiarChatSchema, i), p), atendida: () => cambiar(q, 'atendida', exigirEsquema(cambiarChatSchema, i), p), asignar: () => asignar(q, i, p), etiquetar: () => etiquetar(q, i, p),
    nota: () => ponerNota(q, i, p), nota_quitar: () => quitarNota(q, exigirEsquema(quitarNotaSchema, i), p), unir: () => unir(q, i, p), separar: () => separar(q, i, p), sugerir: () => sugerir(q, i, p), resumir: () => resumir(q, i, p) };
  if (!Object.hasOwn(w, accion)) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  // Un envío repetido por la red no le llega dos veces al paciente
  return json(await (accion === 'contestar' || accion === 'plantilla' ? idempotente(req, ctx.usuarioId, `conversaciones.${accion}`, i, w[accion]!) : w[accion]!()), SIN_CACHE);
});

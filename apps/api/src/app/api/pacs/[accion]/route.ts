import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { GET as LEER, POST as ESCRIBIR, PERMISO_ENTRADA, filtrosDe } from '@/modulos/pacs/acciones';
import type { Quien } from '@/modulos/pacs/comun';
import { esquemasPacs, TOPE_ENVIO_PACS } from '@/modulos/pacs/esquemas';
import { verArchivo } from '@/modulos/pacs/imagenes/ver';
import { verSinAsignar } from '@/modulos/pacs/puente/bandeja';
import { csv } from '@/modulos/pacs/lista/csv';
import { subir } from '@/modulos/pacs/imagenes/subir';
import { chatVivo } from '@/modulos/pacs/ia/chat';
import { guardarCollage } from '@/modulos/pacs/imagenes/collage';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/pacs/:accion — lecturas del módulo PACS (registro en modulos/pacs/acciones.ts). */
export const GET = conAuth<P>(PERMISO_ENTRADA, async (req, ctx, { accion }) => {
  const sp = new URL(req.url).searchParams, q: Quien = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  // Archivos clínicos y CSV salen tal cual (no JSON), con sesión, permiso y bitácora
  if (accion === 'archivo') return verArchivo(q, sp.get('id'), sp.get('modo') ?? '', p);
  if (accion === 'sin_asignar_archivo') return verSinAsignar(q, sp.get('id'));
  if (accion === 'csv') {
    const r = await csv(q, filtrosDe(sp), p);
    return new Response(r.cuerpo, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
      'Content-Disposition': `attachment; filename="${r.nombre}"` } });
  }
  const f = LEER[accion];
  if (!f) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await f(sp, { q, p, origen: new URL(req.url).origin }), SIN_CACHE);
});

/** POST /api/pacs/:accion — acciones que cambian algo (cada una revisa su permiso y queda en la bitácora). */
export const POST = conAuth<P>(PERMISO_ENTRADA, async (req, ctx, { accion }) => {
  const q: Quien = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  if (accion === 'subir') { // multipart: estudio_id, imagen, anotacion, es_clave y video (MP4 de la captura, pacs-d5a)
    const fd = await req.formData().catch(() => null), a = fd?.get('imagen');
    if (!fd || !(a instanceof File)) throw new HttpError(400, 'No se recibió ningún archivo.', 'archivo');
    const v = fd.get('video');
    return json(await subir(q, fd.get('estudio_id'), a, fd.get('anotacion'), fd.get('es_clave') === '1', p, v instanceof File ? v : undefined), SIN_CACHE);
  }
  if (accion === 'collage') { // multipart: estudio_id, imagen (PNG/JPG), receta (JSON), archivo_id (editar), nombre
    const fd = await req.formData().catch(() => null);
    if (!fd) throw new HttpError(400, 'No se recibió el collage.', 'archivo');
    return json(await guardarCollage(q, fd, p), SIN_CACHE);
  }
  const f = ESCRIBIR[accion], vivo = accion === 'ia_chat_vivo';
  if (!f && !vivo) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  const i = porAccion(esquemasPacs, accion, await leerObjeto(req, accion === 'enviar' ? TOPE_ENVIO_PACS : 8_000_000));
  if (vivo || !f) return chatVivo(q, i, p); // la respuesta de la IA, por partes
  return json(await f(i, { q, p, origen: new URL(req.url).origin }), SIN_CACHE);
});

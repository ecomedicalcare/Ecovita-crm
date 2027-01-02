import { datosDicomSchema, estadoPuenteSchema, medidasEquipoSchema } from '@ecovita/shared';
import { celda, leerCon } from '@/lib/esquema';
import { HttpError, json, responderError } from '@/lib/http';
import { z } from 'zod';
import { permitir } from '@/lib/limites';
import { peticionDe } from '@/modulos/acceso/peticion';
import { claveDe, puenteDe } from '@/modulos/pacs/puente/clave';
import { canjearCodigo } from '@/modulos/pacs/puente/codigo';
import { estadoPuente, listaTrabajo } from '@/modulos/pacs/puente/lista';
import { recibirImagen } from '@/modulos/pacs/puente/recibir';
import { recibirMedidas } from '@/modulos/pacs/puente/medidas';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type Ctx = { params: Promise<{ accion: string }> };

/**
 * /api/pacs/puente/:accion — el puente PACS de la clínica (pacs-d1, docs/plan-pacs-equipos.md §6). Pública a propósito
 * (no hay usuario): se entra con la clave del puente, que solo sirve para esto, vence y se revoca desde Configuración.
 * GET lista-trabajo · POST recibir (multipart: imagen + datos JSON) · POST medidas (JSON, pacs-d3c) · POST estado (latido).
 */
const zod = <T>(r: { success: true; data: T } | { success: false; error: { issues: { message: string }[] } }): T => {
  if (!r.success) throw new HttpError(400, `Datos del puente no válidos: ${r.error.issues[0]?.message ?? 'revisa el formato'}.`, 'validacion');
  return r.data;
};

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { accion } = await params, p = peticionDe(req);
    if (accion !== 'lista-trabajo') throw new HttpError(404, 'Acción no reconocida.', 'accion');
    if (!(await permitir(`pacs-puente-lista:${p.ip}`, 60, 60))) throw new HttpError(429, 'Demasiadas consultas: espera un minuto.', 'limite');
    return json(await listaTrabajo(await puenteDe(claveDe(req), p, 'lista de trabajo'), p), SIN_CACHE);
  } catch (e) { return responderError(e, 'pacs/puente'); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { accion } = await params, p = peticionDe(req);
    if (accion === 'estado') {
      if (!(await permitir(`pacs-puente-estado:${p.ip}`, 30, 60))) throw new HttpError(429, 'Demasiados avisos: espera un minuto.', 'limite');
      const pu = await puenteDe(claveDe(req), p, 'estado');
      return json(await estadoPuente(pu, zod(estadoPuenteSchema.safeParse(await req.json().catch(() => null)))), SIN_CACHE);
    }
    if (accion === 'vincular') { // pacs-d3: el instalador canjea el código de 10 minutos por la clave del puente
      const b = await leerCon(req, z.object({ codigo: celda, version: celda })); // N3-03
      return json(await canjearCodigo(b.codigo, b.version, p), SIN_CACHE);
    }
    if (accion === 'medidas') { // pacs-d3c: las medidas del ecógrafo (DICOM SR), ya leídas por el puente
      if (!(await permitir(`pacs-puente-medidas:${p.ip}`, 120, 60))) throw new HttpError(429, 'Demasiados envíos: espera un minuto.', 'limite');
      const pu = await puenteDe(claveDe(req), p, 'medidas');
      return json(await recibirMedidas(pu, zod(medidasEquipoSchema.safeParse(await req.json().catch(() => null))), p), SIN_CACHE);
    }
    if (accion !== 'recibir') throw new HttpError(404, 'Acción no reconocida.', 'accion');
    if (!(await permitir(`pacs-puente-recibir:${p.ip}`, 600, 60))) throw new HttpError(429, 'Demasiadas imágenes a la vez: espera un minuto.', 'limite');
    const pu = await puenteDe(claveDe(req), p, 'recibir');
    const fd = await req.formData().catch(() => null), a = fd?.get('imagen'), datos = fd?.get('datos');
    if (!fd || !(a instanceof File) || typeof datos !== 'string') throw new HttpError(400, 'Falta la imagen o sus datos DICOM.', 'archivo');
    const d = zod(datosDicomSchema.safeParse((() => { try { return JSON.parse(datos); } catch { return null; } })()));
    const vid = fd.get('video'); // pacs-d3b: el clip en MP4, opcional
    return json(await recibirImagen(pu, d, Buffer.from(await a.arrayBuffer()), p, vid instanceof File ? Buffer.from(await vid.arrayBuffer()) : undefined), SIN_CACHE);
  } catch (e) { return responderError(e, 'pacs/puente'); }
}

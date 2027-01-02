import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { esquemasEcf } from '@/modulos/fiscal/ecf/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { estadoEcf } from '@/modulos/fiscal/ecf/estado';
import { guardarClaveApi, quitarSecreto, subirCertificado } from '@/modulos/fiscal/ecf/guardar';
import { cambiarAmbiente, leerCertificacion, marcarPaso } from '@/modulos/fiscal/ecf/certificacion';
import { cambiarModo, verificarEcf } from '@/modulos/fiscal/ecf/verificar';

export const runtime = 'nodejs';
export const maxDuration = 120;
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/ecf/:accion — asistente de Facturación electrónica (fin-5b). Todo pide «Configurar contabilidad» (Configuraciones
 * › Finanzas): GET estado; POST certificado (multipart: archivo + clave), clave_api, quitar, verificar, activar, desactivar.
 * Certificación e-CF (fin-6): GET certificacion; POST cert_paso (marcar un paso) y cert_ambiente (cambiar el ambiente).
 */
export const GET = conAuth<P>(null, async (_req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion === 'certificacion') return json(await leerCertificacion(q), SIN_CACHE);
  if (accion !== 'estado') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await estadoEcf(q), SIN_CACHE);
});

export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  if (accion === 'certificado') {
    const f = await req.formData().catch(() => null);
    return json(await subirCertificado(q, (f?.get('archivo') as File | null) ?? null, String(f?.get('clave') ?? ''), p));
  }
  const i = porAccion(esquemasEcf, accion, await leerObjeto(req));
  const w: Record<string, () => Promise<unknown>> = { clave_api: () => guardarClaveApi(q, String(i.clave ?? ''), p), quitar: () => quitarSecreto(q, String(i.que ?? ''), p),
    verificar: () => verificarEcf(q, p), activar: () => cambiarModo(q, true, p), desactivar: () => cambiarModo(q, false, p),
    cert_paso: () => marcarPaso(q, i, p), cert_ambiente: () => cambiarAmbiente(q, String(i.ambiente ?? ''), p) };
  return json(await w[accion]!());
});

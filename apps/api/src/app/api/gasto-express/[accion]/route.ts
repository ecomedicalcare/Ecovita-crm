import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { esquemasGasto } from '@/modulos/gastoexpress/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { clasificarGx, descartarGx, interpretarGx, leerGx, reglaBorrarGx, reglaGuardarGx, reglasGx, resumenGx } from '@/modulos/gastoexpress/acciones';
import { verComprobante } from '@/modulos/gastoexpress/comprobante';
import { guardarGx } from '@/modulos/gastoexpress/guardar';
import { puede } from '@/modulos/tesoreria/comun';
import { idempotente } from '@/lib/idempotencia';

export const runtime = 'nodejs';
export const maxDuration = 90;
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/gasto-express/:accion — Gasto Express (fin-7b2). Entrar «puede_usar_gasto_express»; leer, interpretar, clasificar
 * y guardar «puede_registrar_gasto_express»; reglas «puede_editar_reglas_gasto» (cada función lo revisa). El comprobante
 * de un gasto se ve con «Gasto Express» o «Ver contabilidad», nunca por URL pública.
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  if (accion === 'comprobante') {
    if (!puede(q, 'puede_usar_gasto_express') && !puede(q, 'puede_ver_contabilidad')) throw new HttpError(403, 'No tienes permiso para ver comprobantes.', 'sin_permiso');
    return verComprobante(Number(sp.get('id')) || 0);
  }
  const r: Record<string, () => Promise<unknown>> = { resumen: () => resumenGx(q), reglas: () => reglasGx(q) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

export const POST = conAuth<P>('puede_usar_gasto_express', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  if (accion === 'leer') {
    const fd = await req.formData().catch(() => null), a = fd?.get('archivo');
    if (!a || typeof a === 'string') throw new HttpError(400, 'No llegó la foto. Intenta de nuevo.', 'archivo');
    if (a.size > 8 * 1024 * 1024) throw new HttpError(413, 'La foto pesa más de 8 MB.', 'archivo');
    return json(await leerGx(q, Buffer.from(await a.arrayBuffer()), p));
  }
  const crudo = await leerObjeto(req, 200_000), i = porAccion(esquemasGasto, accion, crudo);
  const w: Record<string, () => Promise<unknown>> = { interpretar: () => interpretarGx(q, i, p), clasificar: () => clasificarGx(q, i), descartar: () => descartarGx(q, i),
    guardar: () => guardarGx(q, i, p), regla_guardar: () => reglaGuardarGx(q, i, p), regla_borrar: () => reglaBorrarGx(q, i, p) };
  return json(await idempotente(req, ctx.usuarioId, `gasto-express.${accion}`, crudo, w[accion]!)); // fin-14b
});

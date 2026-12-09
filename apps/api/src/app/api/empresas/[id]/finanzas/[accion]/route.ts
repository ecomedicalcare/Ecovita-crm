import { cotizarSchema, facturarSchema, recordatorioSchema, tarifaSchema } from '@ecovita/shared';
import type { ZodTypeAny, output } from 'zod';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { cotizarEmpresa } from '@/modulos/empresas/cotizar';
import { recordatorioCobro } from '@/modulos/empresas/cobros';
import { anexoFactura, facturarEmpresa, pendientesFacturar } from '@/modulos/empresas/facturar';
import { finanzasEmpresa, guardarTarifa, permisosFin, quitarTarifa } from '@/modulos/empresas/finanzas';
import { idempotente } from '@/lib/idempotencia';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { id: string; accion: string };
const num = (v: unknown, campo: string) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${campo} inválido.`, 'id_invalido'); return n; };
function validar<S extends ZodTypeAny>(z: S, b: unknown): output<S> {
  const r = z.safeParse(b);
  if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? 'Datos inválidos.', 'datos_invalidos');
  return r.data;
}

/**
 * GET /api/empresas/:id/finanzas/ver — tarifario, cotizaciones, facturas y dinero (ver facturas) · pendientes — atendidos
 * sin facturar, por jornada (crear facturas) · anexo?factura= — CSV por empleado (ver facturas, a la bitácora).
 */
export const GET = conAuth<P>('puede_ver_empresas', async (req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion === 'anexo') return anexoFactura(q, e, num(new URL(req.url).searchParams.get('factura'), 'Factura'), peticionDe(req));
  if (accion === 'pendientes') {
    if (!permisosFin(q).facturar) throw new HttpError(403, 'Para facturar necesitas crear facturas.', 'sin_permiso');
    return json({ filas: await pendientesFacturar(e) }, SIN_CACHE);
  }
  if (accion !== 'ver') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await finanzasEmpresa(q, e), SIN_CACHE);
});

/** POST /api/empresas/:id/finanzas/tarifa · quitar_tarifa · cotizar · facturar (crear facturas) · recordatorio (ver facturas). */
export const POST = conAuth<P>('puede_ver_empresas', async (req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const r: Record<string, () => Promise<unknown>> = {
    tarifa: () => guardarTarifa(q, e, Number(b.id) || 0, validar(tarifaSchema, b), p),
    quitar_tarifa: () => quitarTarifa(q, e, num(b.id, 'Precio'), p),
    cotizar: () => cotizarEmpresa(q, e, validar(cotizarSchema, b), p),
    facturar: () => facturarEmpresa(q, e, validar(facturarSchema, b), p),
    recordatorio: () => recordatorioCobro(q, e, validar(recordatorioSchema, b), p),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await idempotente(req, ctx.usuarioId, `empresas.${e}.finanzas.${accion}`, b, r[accion]), SIN_CACHE); // fin-14b
});

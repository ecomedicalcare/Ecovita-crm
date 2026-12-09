import { cotizarSchema, tarifaSchema } from '@ecovita/shared';
import type { ZodTypeAny, output } from 'zod';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { cotizarEmpresa } from '@/modulos/empresas/cotizar';
import { finanzasEmpresa, guardarTarifa, quitarTarifa } from '@/modulos/empresas/finanzas';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { id: string; accion: string };
const num = (v: unknown, campo: string) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${campo} inválido.`, 'id_invalido'); return n; };
function validar<S extends ZodTypeAny>(z: S, b: unknown): output<S> {
  const r = z.safeParse(b);
  if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? 'Datos inválidos.', 'datos_invalidos');
  return r.data;
}

/** GET /api/empresas/:id/finanzas/ver — tarifario y cotizaciones (ver facturas, revisado en el servicio). */
export const GET = conAuth<P>('puede_ver_empresas', async (_req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion !== 'ver') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await finanzasEmpresa(q, e), SIN_CACHE);
});

/** POST /api/empresas/:id/finanzas/tarifa · quitar_tarifa · cotizar (crear facturas, revisado en el servicio). */
export const POST = conAuth<P>('puede_ver_empresas', async (req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const r: Record<string, () => Promise<unknown>> = {
    tarifa: () => guardarTarifa(q, e, Number(b.id) || 0, validar(tarifaSchema, b), p),
    quitar_tarifa: () => quitarTarifa(q, e, num(b.id, 'Precio'), p),
    cotizar: () => cotizarEmpresa(q, e, validar(cotizarSchema, b), p),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

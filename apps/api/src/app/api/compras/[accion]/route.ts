import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { catalogoCompras } from '@/modulos/compras/catalogo';
import { anularCompra, guardarCompra, leerCompra, listarCompras } from '@/modulos/compras/facturas';
import { anularPagoCompra, pagarCompra } from '@/modulos/compras/pagos';
import { reporte606, txt606 } from '@/modulos/compras/r606';
import { idempotente } from '@/lib/idempotencia';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/compras/:accion — Compras (fin-7c1): facturas de proveedor, pagos y el 606. Entrar pide «Ver contabilidad»;
 * registrar «Registrar movimientos»; editar, pagar y anular «Editar movimientos» (cada función lo revisa). El TXT del 606
 * queda en la bitácora.
 */
export const GET = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  if (accion === 'txt606') return txt606(q, sp.get('periodo'), peticionDe(req));
  const r: Record<string, () => Promise<unknown>> = { lista: () => listarCompras(q, sp), ver: () => leerCompra(q, Number(sp.get('id')) || 0),
    catalogo: () => catalogoCompras(q), r606: () => reporte606(q, sp.get('periodo')) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

export const POST = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>, q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { guardar: () => guardarCompra(q, i, p), anular: () => anularCompra(q, i, p), pagar: () => pagarCompra(q, i, p), anular_pago: () => anularPagoCompra(q, i, p) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await idempotente(req, ctx.usuarioId, `compras.${accion}`, i, w[accion])); // fin-14b
});

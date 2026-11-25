import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { accionCuenta, catalogoTes, guardarCuenta, paginaTes } from '@/modulos/tesoreria/cuentas';
import { cuentasPorCobrar, cuentasPorPagar } from '@/modulos/tesoreria/antiguedad';
import { accionGasto, guardarGasto, listarGastos } from '@/modulos/tesoreria/gastos';
import { contabilizarMov, movimientos, registrarMov, transferir } from '@/modulos/tesoreria/movimientos';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/tesoreria/:accion — Tesorería (fin-7a). Entrar pide «Ver contabilidad»; crear cuentas «Registrar movimientos»;
 * editar, mover dinero, transferir y contabilizar «Editar movimientos» (como la Contabilidad del CRM).
 */
export const GET = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  const r: Record<string, () => Promise<unknown>> = { pagina: () => paginaTes(q), movimientos: () => movimientos(q, sp), catalogo: () => catalogoTes(q), gastos: () => listarGastos(q, sp), cxp: () => cuentasPorPagar(q, sp.get('corte')), cxc: () => cuentasPorCobrar(q, sp.get('corte')) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

export const POST = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>, q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { guardar: () => guardarCuenta(q, i, p), accion: () => accionCuenta(q, i, p), mov: () => registrarMov(q, i, p),
    contabilizar: () => contabilizarMov(q, i, p), transferir: () => transferir(q, i, p),
    gasto: () => guardarGasto(q, i, p), gasto_accion: () => accionGasto(q, i, p) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion]());
});

import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { TOPE_EXTRACTO, esquemasTesoreria } from '@/modulos/tesoreria/esquemas';
import { accionCuenta, catalogoTes, guardarCuenta, paginaTes } from '@/modulos/tesoreria/cuentas';
import { cuentasPorCobrar, cuentasPorPagar } from '@/modulos/tesoreria/antiguedad';
import { accionGasto, guardarGasto, listarGastos } from '@/modulos/tesoreria/gastos';
import { conciliacionContable } from '@/modulos/tesoreria/concContable';
import { cerrarConciliacion, crearConciliacion, listarConciliaciones, previaExtracto, verConciliacion } from '@/modulos/tesoreria/conciliacion';
import { accionLinea, reEmparejar } from '@/modulos/tesoreria/conciliacionLineas';
import { borrarTasa, guardarTasa, tasasHoy } from '@/modulos/tesoreria/tasas';
import { contabilizarMov, movimientos, registrarMov, transferir } from '@/modulos/tesoreria/movimientos';
import { pulsoTes } from '@/modulos/tesoreria/pulso';
import { idempotente } from '@/lib/idempotencia';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/tesoreria/:accion — Tesorería (fin-7a). Entrar pide «Ver contabilidad»; crear cuentas «Registrar movimientos»;
 * editar, mover dinero, transferir y contabilizar «Editar movimientos» (como la Contabilidad del CRM).
 */
export const GET = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  const r: Record<string, () => Promise<unknown>> = { pagina: () => paginaTes(q), movimientos: () => movimientos(q, sp), catalogo: () => catalogoTes(q), gastos: () => listarGastos(q, sp), cxp: () => cuentasPorPagar(q, sp.get('corte')), cxc: () => cuentasPorCobrar(q, sp.get('corte')),
    conciliaciones: () => listarConciliaciones(q, Number(sp.get('banco')) || 0), conciliacion: () => verConciliacion(q, Number(sp.get('id')) || 0),
    conc_contable: () => conciliacionContable(q, sp.get('hasta')), tasas: () => tasasHoy(q), pulso: () => pulsoTes(q) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

export const POST = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const crudo = await leerObjeto(req, TOPE_EXTRACTO), i = porAccion(esquemasTesoreria, accion, crudo), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { guardar: () => guardarCuenta(q, i, p), accion: () => accionCuenta(q, i, p), mov: () => registrarMov(q, i, p),
    contabilizar: () => contabilizarMov(q, i, p), transferir: () => transferir(q, i, p),
    gasto: () => guardarGasto(q, i, p), gasto_accion: () => accionGasto(q, i, p),
    extracto_previa: async () => previaExtracto(q, i), conciliar: () => crearConciliacion(q, i, p), conciliacion_accion: () => cerrarConciliacion(q, i, p),
    conciliacion_linea: () => accionLinea(q, i, p), conciliacion_auto: () => reEmparejar(q, i),
    tasa: () => guardarTasa(q, i, p), tasa_borrar: () => borrarTasa(q, i, p) };
  return json(await idempotente(req, ctx.usuarioId, `tesoreria.${accion}`, crudo, w[accion]!)); // fin-14b
});

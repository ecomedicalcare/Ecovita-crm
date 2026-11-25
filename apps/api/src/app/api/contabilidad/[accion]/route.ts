import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { accionAsiento, guardarAsiento } from '@/modulos/contabilidad/asientoEscribir';
import { leerAsiento, listarAsientos } from '@/modulos/contabilidad/asientos';
import { accionCatalogo, guardarCatalogo, listarCatalogo } from '@/modulos/contabilidad/catalogos';
import { accionCuenta, cargarCatalogoBase, guardarCuenta, planCuentas } from '@/modulos/contabilidad/cuentas';
import { mayorCsv, mayorCuenta } from '@/modulos/contabilidad/mayor';
import { resumenCtb } from '@/modulos/contabilidad/resumen';
import { pulsoContab } from '@/modulos/tesoreria/pulso';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/contabilidad/:accion — Contabilidad (fin-8a). Ver pide «Ver contabilidad»; crear (cuentas, asientos en borrador,
 * catálogos) «Registrar movimientos»; confirmar, cancelar, editar y eliminar «Editar movimientos» (cada función lo
 * revisa, igual que contabilidad-actions.php del CRM). Exportar el mayor queda en la bitácora.
 */
export const GET = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  if (accion === 'mayor_csv') return mayorCsv(q, sp, peticionDe(req));
  const r: Record<string, () => Promise<unknown>> = { resumen: () => resumenCtb(q), pulso: () => pulsoContab(q), cuentas: () => planCuentas(q), asientos: () => listarAsientos(q, sp),
    asiento: () => leerAsiento(q, Number(sp.get('id')) || 0), mayor: () => mayorCuenta(q, sp), catalogo: () => listarCatalogo(q, sp.get('cat')) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

export const POST = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>, q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { cuenta: () => guardarCuenta(q, i, p), cuenta_accion: () => accionCuenta(q, i, p), catalogo_base: () => cargarCatalogoBase(q, p),
    asiento: () => guardarAsiento(q, i, p), asiento_accion: () => accionAsiento(q, i, p), catalogo: () => guardarCatalogo(q, i, p), catalogo_accion: () => accionCatalogo(q, i, p) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion]());
});

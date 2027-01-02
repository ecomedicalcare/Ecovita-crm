import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { esquemasContabilidad } from '@/modulos/contabilidad/esquemas';
import { accionAsiento, guardarAsiento } from '@/modulos/contabilidad/asientoEscribir';
import { leerAsiento, listarAsientos } from '@/modulos/contabilidad/asientos';
import { accionCatalogo, guardarCatalogo, listarCatalogo } from '@/modulos/contabilidad/catalogos';
import { accionCuenta, cargarCatalogoBase, guardarCuenta, planCuentas } from '@/modulos/contabilidad/cuentas';
import { mayorCsv, mayorCuenta } from '@/modulos/contabilidad/mayor';
import { aplicarCierre, propuestaCierre, revertirCierre } from '@/modulos/contabilidad/cierreAnual';
import { leerHistorial, listarPeriodos } from '@/modulos/contabilidad/periodos';
import { contableGuardar, fiscalGuardar, periodoEliminar, periodoSiguiente, periodosGenerar } from '@/modulos/contabilidad/periodosAcciones';
import { accionPeriodo, revisarCierre } from '@/modulos/contabilidad/periodosCierre';
import { propuestaGenerar } from '@/modulos/contabilidad/periodosGenerar';
import { balance, balanza, resultados } from '@/modulos/contabilidad/reportes';
import { centros, flujo, itbis } from '@/modulos/contabilidad/reportes2';
import { reporteCsv } from '@/modulos/contabilidad/reportesCsv';
import { resumenCtb } from '@/modulos/contabilidad/resumen';
import { pulsoContab } from '@/modulos/tesoreria/pulso';
import { alertasCtb, contabilizarVentas, descartarAlerta } from '@/modulos/contabilidad/alertas';
import { idempotente } from '@/lib/idempotencia';
import { idInterno, resolverIds } from '@/lib/idPublico';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/contabilidad/:accion — Contabilidad (fin-8a). Ver pide «Ver contabilidad»; crear (cuentas, asientos en borrador,
 * catálogos) «Registrar movimientos»; confirmar, cancelar, editar y eliminar «Editar movimientos» (cada función lo
 * revisa, igual que contabilidad-actions.php del CRM). Exportar el mayor queda en la bitácora. Períodos (fin-8b1): editar pide
 * «Editar movimientos»; cerrar y el cierre anual «Cerrar períodos»; reabrir y revertir «Reabrir períodos».
 */
export const GET = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  if (accion === 'mayor_csv') return mayorCsv(q, sp, peticionDe(req));
  if (accion === 'reporte_csv') return reporteCsv(q, sp, peticionDe(req));
  const r: Record<string, () => Promise<unknown>> = { resumen: () => resumenCtb(q), alertas: () => alertasCtb(q), pulso: () => pulsoContab(q), cuentas: () => planCuentas(q), asientos: () => listarAsientos(q, sp),
    asiento: async () => leerAsiento(q, await idInterno(q, 'asiento', sp.get('id'), peticionDe(req))), // fin-14c: el id público (UUID) del asiento
    mayor: () => mayorCuenta(q, sp), catalogo: () => listarCatalogo(q, sp.get('cat')),
    periodos: () => listarPeriodos(q), periodo_revision: () => revisarCierre(q, Number(sp.get('id')) || 0), periodo_propuesta: () => propuestaGenerar(q, Number(sp.get('id')) || 0, sp.get('tipo') ?? 'mensual'),
    cierre_anual: () => propuestaCierre(q, Number(sp.get('id')) || 0), periodo_historial: () => leerHistorial(q, sp.get('tipo') ?? '', Number(sp.get('id')) || 0),
    rep_balanza: () => balanza(q, sp), rep_resultados: () => resultados(q, sp), rep_balance: () => balance(q, sp), rep_flujo: () => flujo(q, sp), rep_itbis: () => itbis(q, sp), rep_centros: () => centros(q, sp) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

export const POST = conAuth<P>('puede_ver_contabilidad', async (req, ctx, { accion }) => {
  const crudo = await leerObjeto(req, 2_000_000), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const i = porAccion(esquemasContabilidad, accion, accion === 'asiento' || accion === 'asiento_accion' ? await resolverIds(q, crudo, { id: 'asiento' }, p) : crudo); // fin-14c
  const w: Record<string, () => Promise<unknown>> = { cuenta: () => guardarCuenta(q, i, p), cuenta_accion: () => accionCuenta(q, i, p), catalogo_base: () => cargarCatalogoBase(q, p),
    asiento: () => guardarAsiento(q, i, p), asiento_accion: () => accionAsiento(q, i, p), catalogo: () => guardarCatalogo(q, i, p), catalogo_accion: () => accionCatalogo(q, i, p),
    periodo_fiscal: () => fiscalGuardar(q, i, p), periodo: () => contableGuardar(q, i, p), periodo_eliminar: () => periodoEliminar(q, i, p), periodo_generar: () => periodosGenerar(q, i, p),
    periodo_siguiente: () => periodoSiguiente(q, i, p), periodo_accion: () => accionPeriodo(q, i, p), cierre_anual: () => aplicarCierre(q, Number(i.id) || 0, p),
    cierre_anual_revertir: () => revertirCierre(q, Number(i.id) || 0, i.motivo, p), alerta_descartar: () => descartarAlerta(q, i, p), ventas_contabilizar: () => contabilizarVentas(q, p) };
  return json(await idempotente(req, ctx.usuarioId, `contabilidad.${accion}`, crudo, w[accion]!)); // fin-14b
});

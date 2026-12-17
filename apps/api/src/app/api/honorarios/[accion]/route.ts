import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { guardarMedicoArs, quienFactura, quitarMedicoArs } from '@/modulos/honorarios/ars';
import { guardarAcuerdo, guardarRegla, quitarRegla } from '@/modulos/honorarios/escribir';
import { historialHonorarios, verHonorarios } from '@/modulos/honorarios/leer';
import { calcularMesHonorarios } from '@/modulos/honorarios/liq-calcular';
import { agregarAjuste, agregarObjecion, anularLiquidacion, aprobarLiquidacion, quitarAjuste, resolverObjecion } from '@/modulos/honorarios/liq-escribir';
import { pagarLiquidacion } from '@/modulos/honorarios/liq-pagar';
import { enviarLiquidacion, imprimirPagoLiq } from '@/modulos/honorarios/liq-envio';
import { enviarConstancia, imprimirConstancia, verConstancias } from '@/modulos/honorarios/constancia';
import { guardarCfgHonorarios, verCfgHonorarios } from '@/modulos/honorarios/cfg';
import { imprimirLiquidacion, listarLiquidaciones, verLiquidacion } from '@/modulos/honorarios/liq-leer';
import { datosProduccion, exportarProduccion } from '@/modulos/honorarios/produccion';
import { datosSimulacion, exportarSimulacion } from '@/modulos/honorarios/simular';
import { exportarRepHon, verReporteHon } from '@/modulos/honorarios/reportes';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/honorarios/:accion — Honorarios médicos (hon-1, H11): solo quien ve honorarios; las escrituras piden gestionarlos. */
export const GET = conAuth<P>('puede_ver_honorarios', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const s = new URL(req.url).searchParams;
  if (accion === 'exportar-simulacion') return exportarSimulacion(q, s, peticionDe(req)); // hon-1b (H10), con bitácora
  if (accion === 'exportar-produccion') return exportarProduccion(q, s, peticionDe(req)); // hon-2b (A3), con bitácora
  if (accion === 'exportar-reporte') return exportarRepHon(q, s, peticionDe(req)); // hon-4c (P10), bitácora estricta
  const r: Record<string, () => Promise<unknown>> = { acuerdos: () => verHonorarios(q), historial: () => historialHonorarios(s), simular: () => datosSimulacion(q, s),
    'quien-factura': () => quienFactura(q), produccion: () => datosProduccion(q, s),
    // hon-3a: liquidaciones; el PDF queda en la bitácora estricta
    liquidaciones: () => listarLiquidaciones(q, s), liquidacion: () => verLiquidacion(q, Number(s.get('id')) || 0),
    'imprimir-liquidacion': () => imprimirLiquidacion(q, Number(s.get('id')) || 0, peticionDe(req)),
    'imprimir-pago-liquidacion': () => imprimirPagoLiq(q, Number(s.get('id')) || 0, peticionDe(req)), config: () => verCfgHonorarios(q),
    constancias: () => verConstancias(q, s), reporte: () => verReporteHon(q, s), 'imprimir-constancia': () => imprimirConstancia(q, s, peticionDe(req)) };
  const hacer = Object.hasOwn(r, accion) ? r[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});

export const POST = conAuth<P>('puede_ver_honorarios', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    regla: () => guardarRegla(q, i, p), 'quitar-regla': () => quitarRegla(q, i, p), acuerdo: () => guardarAcuerdo(q, i, p),
    'medico-ars': () => guardarMedicoArs(q, i, p), 'quitar-medico-ars': () => quitarMedicoArs(q, i, p),
    'calcular-liquidaciones': () => calcularMesHonorarios(q, i, p), 'ajuste-liquidacion': () => agregarAjuste(q, i, p),
    'quitar-ajuste-liquidacion': () => quitarAjuste(q, i, p), 'objecion-liquidacion': () => agregarObjecion(q, i, p),
    'resolver-objecion': () => resolverObjecion(q, i, p), 'aprobar-liquidacion': () => aprobarLiquidacion(q, i, p),
    'anular-liquidacion': () => anularLiquidacion(q, i, p), 'pagar-liquidacion': () => pagarLiquidacion(q, i, p),
    'enviar-liquidacion': () => enviarLiquidacion(q, i, p), config: () => guardarCfgHonorarios(q, i, p),
    'enviar-constancia': () => enviarConstancia(q, i, p),
  };
  const hacer = Object.hasOwn(w, accion) ? w[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});

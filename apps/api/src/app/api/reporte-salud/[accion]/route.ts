import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasReporteSalud, TOPE_ADJUNTO } from '@/modulos/reporte-salud/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { datosRs, excelRs, filtrosDe, listaRs, opcionesRs, pdfRs } from '@/modulos/reporte-salud/servicio';
import { guardarUmbralesRs } from '@/modulos/reporte-salud/umbrales';
import { anularRs, emitidoRs, emitidosRs, emitirRs } from '@/modulos/reporte-salud/emision';
import { contextoEnvioRs, enviarRs } from '@/modulos/reporte-salud/envio';
import { compararApi, tendenciaApi } from '@/modulos/reporte-salud/analisis';
import { seguimientoRs } from '@/modulos/reporte-salud/seguimiento';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };

/**
 * GET /api/reporte-salud/:accion — opciones, datos (resumen y gráficas), lista (paginada) y pdf (datos completos para el
 * PDF del navegador; pide además puede_descargar_reporte_salud y queda en la bitácora), tendencia y comparar (M7/M8).
 * Mismo permiso que reporte-salud.php.
 */
export const GET = conAuth<{ accion: string }>('puede_ver_reporte_salud', async (req, ctx, { accion }) => {
  const sp = new URL(req.url).searchParams, q = { uid: ctx.usuarioId, claims: ctx.claims }, f = filtrosDe(sp);
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opcionesRs(q),
    datos: () => datosRs(f),
    lista: () => listaRs(f, sp),
    pdf: async () => {
      const em = Number(sp.get('emitido')) || 0;
      if (!em) return pdfRs(q, f, peticionDe(req));
      const e = await emitidoRs(em);
      return pdfRs(q, e.filtros, peticionDe(req), e);
    },
    emitidos: () => emitidosRs(Number(sp.get('empresa')) || 0),
    envio: () => contextoEnvioRs(q, Number(sp.get('id')) || 0),
    excel: () => excelRs(q, f, peticionDe(req)),
    tendencia: () => tendenciaApi(f),
    comparar: () => compararApi(q, f),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/reporte-salud/:accion — umbrales (M2), emitir y anular (M5/M6), enviar a la empresa (M10) y seguimiento de prioritarios (M11). */
export const POST = conAuth<{ accion: string }>('puede_ver_reporte_salud', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, cuerpo = porAccion(esquemasReporteSalud, accion, await leerObjeto(req, accion === 'enviar' ? TOPE_ADJUNTO : 1_000_000));
  const r: Record<string, () => Promise<unknown>> = {
    umbrales: () => guardarUmbralesRs(q, cuerpo, peticionDe(req)),
    emitir: () => emitirRs(q, cuerpo, peticionDe(req)),
    anular: () => anularRs(q, cuerpo, peticionDe(req)),
    enviar: () => enviarRs(q, cuerpo, peticionDe(req)),
    seguimiento: () => seguimientoRs(q, cuerpo, peticionDe(req)),
  };
  return json(await r[accion]!(), SIN_CACHE);
});

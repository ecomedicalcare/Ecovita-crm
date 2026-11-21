import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { datosRs, filtrosDe, listaRs, opcionesRs, pdfRs } from '@/modulos/reporte-salud/servicio';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };

/**
 * GET /api/reporte-salud/:accion — opciones, datos (resumen y gráficas), lista (paginada) y pdf (datos completos para el
 * PDF del navegador; pide además puede_descargar_reporte_salud y queda en la bitácora). Mismo permiso que reporte-salud.php.
 */
export const GET = conAuth<{ accion: string }>('puede_ver_reporte_salud', async (req, ctx, { accion }) => {
  const sp = new URL(req.url).searchParams, q = { uid: ctx.usuarioId, claims: ctx.claims }, f = filtrosDe(sp);
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opcionesRs(q),
    datos: () => datosRs(f),
    lista: () => listaRs(f, sp),
    pdf: () => pdfRs(q, f, peticionDe(req)),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

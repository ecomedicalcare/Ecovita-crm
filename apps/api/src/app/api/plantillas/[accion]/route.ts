import type { PedidoGuardarIm } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { leerCon } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { disenoSchema, guardarPlantillasSchema, TOPE_PLANTILLAS } from '@/modulos/plantillas/esquemas';
import { datos, guardar, resumen } from '@/modulos/plantillas/servicio';
import { estadoDisenos, ponerDiseno } from '@/modulos/docmed/diseno';
import { tienePermiso } from '@ecovita/shared';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * GET /api/plantillas/:accion — Documentos médicos › Plantillas (configuracion.php?tab=indicaciones del CRM).
 * Cada acción revisa su propio permiso: Indicación médica (Configuraciones por sección), Certificados o Médico-legales.
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion === 'resumen') return json(await resumen(q), SIN_CACHE);
  if (accion === 'indicaciones') return json(await datos(q, new URL(req.url).origin), SIN_CACHE);
  // doc-4a: «Usar el diseño nuevo» de cada tipo que puede editar quien pregunta
  if (accion === 'disenos') return json(await estadoDisenos(q), SIN_CACHE);
  throw new HttpError(404, 'Acción no reconocida.', 'accion');
});

/** POST /api/plantillas/guardar — ajustes y plantillas rápidas juntos, como «Guardar configuración» del CRM. */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  // doc-3 y doc-4a: «Usar el diseño nuevo» de cada tipo (el permiso de su módulo lo revisa ponerDiseno)
  if (accion === 'diseno') return json(await ponerDiseno({ uid: ctx.usuarioId, claims: ctx.claims }, await leerCon(req, disenoSchema), peticionDe(req)), SIN_CACHE);
  if (accion !== 'guardar') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  if (!tienePermiso(ctx.claims.permisos, ctx.claims.rol, 'puede_cfg_indicaciones')) throw new HttpError(403, 'No tienes permiso para esta acción.', 'sin_permiso');
  const i = (await leerCon(req, guardarPlantillasSchema, TOPE_PLANTILLAS)) as PedidoGuardarIm;
  return json(await guardar({ uid: ctx.usuarioId, claims: ctx.claims }, i, peticionDe(req)), SIN_CACHE);
});

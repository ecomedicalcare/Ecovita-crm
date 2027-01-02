import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { HttpError, json } from '@/lib/http';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import { peticionDe } from '@/modulos/acceso/peticion';
import { borrar, exigirSuper, vaciar } from '@/modulos/papelera/borrar';
import { borrarPacientePrueba } from '@/modulos/papelera/borrar-prueba';
import { detalle, lista, resumen } from '@/modulos/papelera/leer';
import { restaurar } from '@/modulos/papelera/restaurar';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * GET /api/papelera/:accion — Papelera general, lecturas (pap-1): resumen, lista y detalle. Pide sesión; el permiso se
 * revisa por pestaña en el servicio: `puede_ver_papelera` abre todas y el permiso de cada módulo abre la suya (plan §6).
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const r: Record<string, () => Promise<unknown>> = { resumen: () => resumen(q), lista: () => lista(q, s), detalle: () => detalle(q, s) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** Borran para siempre: solo el superadministrador, con su contraseña confirmada hace menos de 10 minutos en esta sesión. */
const DEFINITIVAS = { borrar, vaciar, borrar_paciente_prueba: borrarPacientePrueba } as const;

/**
 * POST /api/papelera/:accion — `restaurar` { elementos: [{ tipo, id }] } (pap-2): el permiso se revisa elemento por elemento
 * en el servicio (general, el del módulo, o lo propio en 24 h). `borrar` { elementos, confirma } y `vaciar` { pestana, confirma }
 * (pap-4): nunca lo fiscal, y lo protegido solo cuando cumple 5 años. `borrar_paciente_prueba`: un paciente de prueba con todo lo suyo.
 */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const definitiva = Object.hasOwn(DEFINITIVAS, accion) ? DEFINITIVAS[accion as keyof typeof DEFINITIVAS] : null;
  if (accion !== 'restaurar' && !definitiva) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  const i = await leerObjeto(req, 300_000);
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (!definitiva) return json(await restaurar(q, i, peticionDe(req)), SIN_CACHE);
  exigirSuper(q);
  await exigirConfirmacion(req, ctx);
  return json(await definitiva(q, i, peticionDe(req)), SIN_CACHE);
});

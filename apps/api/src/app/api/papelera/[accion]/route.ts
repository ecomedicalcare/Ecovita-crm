import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import { peticionDe } from '@/modulos/acceso/peticion';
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

/**
 * POST /api/papelera/:accion — `restaurar` { elementos: [{ tipo, id }] } (pap-2): el permiso se revisa elemento por elemento
 * en el servicio (general, el del módulo, o lo propio en 24 h). `borrar_paciente_prueba` (Carlos, 1-ene-2027): solo el superadministrador, con la contraseña
 * confirmada hace menos de 10 minutos, borra para siempre un paciente de prueba y todo lo suyo (nunca lo fiscal).
 */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  if (accion !== 'restaurar' && accion !== 'borrar_paciente_prueba') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion === 'restaurar') return json(await restaurar(q, i, peticionDe(req)), SIN_CACHE);
  if (q.claims.rol !== 'superadmin') throw new HttpError(403, 'Solo el superadministrador puede borrar pacientes para siempre.', 'sin_permiso');
  await exigirConfirmacion(req, ctx);
  return json(await borrarPacientePrueba(q, i, peticionDe(req)), SIN_CACHE);
});

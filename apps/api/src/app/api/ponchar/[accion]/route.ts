import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { ponerPin } from '@/modulos/ponche/kiosco';
import { marcar, miPonche, pedirAjuste } from '@/modulos/ponche/marcar';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/ponchar/:accion — la persona marca su propia asistencia (pon-2a). Basta la sesión: el servicio exige que el usuario
 * esté unido a un empleado activo y solo toca lo de ese empleado; no hay permiso aparte porque todo empleado marca.
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  if (accion !== 'mio') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await miPonche({ uid: ctx.usuarioId, claims: ctx.claims }, req.headers.get('x-ponche-dispositivo')), SIN_CACHE);
});

export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { marcar: () => marcar(q, i, p), ajuste: () => pedirAjuste(q, i, p), pin: () => ponerPin(q, i, p) };
  const hacer = Object.hasOwn(w, accion) ? w[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});

import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { verHorarios } from '@/modulos/ponche/horarios-leer';
import { asignarTurno, borrarTurno, guardarConfig, guardarSede, guardarTurno } from '@/modulos/ponche/horarios-escribir';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/ponche/:accion — Ponche (pon-1): lo ve quien ve Nómina; cada escritura exige puede_gestionar_ponche. */
export const GET = conAuth<P>('puede_ver_nomina', async (_req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const r: Record<string, () => Promise<unknown>> = { horarios: () => verHorarios(q) };
  const hacer = Object.hasOwn(r, accion) ? r[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});

export const POST = conAuth<P>('puede_ver_nomina', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    turno: () => guardarTurno(q, i, p), 'borrar-turno': () => borrarTurno(q, i, p), asignar: () => asignarTurno(q, i, p),
    sede: () => guardarSede(q, i, p), reglas: () => guardarConfig(q, i, p),
  };
  const hacer = Object.hasOwn(w, accion) ? w[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});

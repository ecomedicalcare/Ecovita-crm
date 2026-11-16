import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { listar, pacientes, resumen, una, usuarios } from '@/modulos/tareas/leer';
import { aviso, bandeja } from '@/modulos/tareas/bandeja';
import { completar, eliminar, guardar, mover, renombrar, restaurar } from '@/modulos/tareas/escribir';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/tareas/:accion — lecturas de Tareas (agenda-tareas-actions.php). */
export const GET = conAuth<P>('puede_ver_tareas', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const r: Record<string, () => Promise<unknown>> = {
    listar: () => listar(q, s), obtener: () => una(q, Number(s.get('id')) || 0), resumen: () => resumen(q),
    usuarios: () => usuarios(q), pacientes: () => pacientes(s.get('q') ?? ''), bandeja: () => bandeja(q, s), aviso: () => aviso(q),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/tareas/:accion — escrituras (cada una revisa quién puede y queda en la bitácora). */
export const POST = conAuth<P>('puede_ver_tareas', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    guardar: () => guardar(q, i, p), completar: () => completar(q, i, p), mover: () => mover(q, i, p),
    renombrar: () => renombrar(q, i, p), eliminar: () => eliminar(q, i, p), restaurar: () => restaurar(q, i, p),
  };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});

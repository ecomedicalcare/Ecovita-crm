import { crearJornadaSchema } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { detalleJornada, listarJornadas } from '@/modulos/empresas/jornadas';
import { crearJornada } from '@/modulos/empresas/jornadas-crear';
import { anularJornada, cerrarJornada } from '@/modulos/empresas/jornadas-estado';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { id: string; accion: string };
const num = (v: unknown, campo: string) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${campo} inválido.`, 'id_invalido'); return n; };

/** GET /api/empresas/:id/jornadas/listar · /detalle?j= (ver la Agenda y los pacientes, revisado en el servicio). */
export const GET = conAuth<P>('puede_ver_empresas', async (req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims };
  const s = new URL(req.url).searchParams;
  const r: Record<string, () => Promise<unknown>> = { listar: () => listarJornadas(q, e), detalle: () => detalleJornada(q, e, num(s.get('j'), 'Jornada')) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/empresas/:id/jornadas/crear (crear citas) · cerrar (editar citas) · anular (cancelar citas). */
export const POST = conAuth<P>('puede_ver_empresas', async (req, ctx, { id, accion }) => {
  const e = num(id, 'ID'), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const r: Record<string, () => Promise<unknown>> = {
    crear: () => {
      const d = crearJornadaSchema.safeParse(b);
      if (!d.success) throw new HttpError(400, d.error.issues[0]?.message ?? 'Datos inválidos.', 'datos_invalidos');
      return crearJornada(q, e, d.data, p);
    },
    cerrar: () => cerrarJornada(q, e, num(b.jornada, 'Jornada'), p),
    anular: () => anularJornada(q, e, num(b.jornada, 'Jornada'), String(b.motivo ?? ''), p),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { registrarLog } from '@/modulos/perfil/registro';

export const runtime = 'nodejs';

/**
 * POST /api/dashboard/exportar {desde, hasta, tipo?: 'instantanea'} — el CSV o la instantánea del panel se arman en la pantalla con los datos que el usuario ya puede ver;
 * aquí solo queda en la bitácora quién exportó y qué período (docs/seguridad.md: exportaciones en la bitácora).
 */
export const POST = conAuth('puede_ver_dashboard', async (req, ctx) => {
  const i = (await req.json().catch(() => ({}))) as { desde?: unknown; hasta?: unknown; tipo?: unknown };
  const f = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '?');
  const foto = i.tipo === 'instantanea';
  await registrarLog(ctx.usuarioId, foto ? 'compartir_instantanea' : 'exportar_csv', 'dashboard',
    `${foto ? 'Compartió una instantánea del Dashboard' : 'Exportó el Dashboard a CSV'} (${f(i.desde)} a ${f(i.hasta)})`, peticionDe(req));
  return json({ ok: true });
});

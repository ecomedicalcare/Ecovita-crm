import { json } from '@/lib/http';
import { desvincular, iniciarVinculo, proveedorDe } from '@/modulos/acceso/externo/perfil';
import { cuerpo, responder, rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** POST /api/perfil/externo — acc-2/acc-3 { accion: 'vincular' | 'desvincular', proveedor, password }. */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await cuerpo(req);
  const p = proveedorDe(d.proveedor);
  const pwd = String(d.password ?? '');
  if (!p) return json({ success: false, error: 'Proveedor no válido.' }, { status: 400 });
  if (d.accion === 'vincular') {
    const r = await iniciarVinculo(ctx.usuarioId, p, pwd, ctx.p);
    return r.success ? json(r, { headers: { 'Cache-Control': 'no-store' } }) : responder(r, ctx);
  }
  if (d.accion === 'desvincular') return responder(await desvincular(ctx.usuarioId, p, pwd, ctx.p), ctx);
  return json({ success: false, error: 'Acción no válida.' }, { status: 400 });
});

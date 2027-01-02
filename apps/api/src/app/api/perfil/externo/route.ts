import { leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { externoSchema } from '@/modulos/acceso/esquemas';
import { desvincular, iniciarVinculo, proveedorDe } from '@/modulos/acceso/externo/perfil';
import { responder, rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** POST /api/perfil/externo — acc-2/acc-3 { accion: 'vincular' | 'desvincular', proveedor, password }. */
export const POST = rutaPerfil(async (req, ctx) => {
  const d = await leerCon(req, externoSchema);
  const p = proveedorDe(d.proveedor);
  if (!p) return json({ success: false, error: 'Proveedor no válido.' }, { status: 400 });
  if (d.accion === 'vincular') {
    const r = await iniciarVinculo(ctx.usuarioId, p, d.password, ctx.p);
    return r.success ? json(r, { headers: { 'Cache-Control': 'no-store' } }) : responder(r, ctx);
  }
  return responder(await desvincular(ctx.usuarioId, p, d.password, ctx.p), ctx);
});

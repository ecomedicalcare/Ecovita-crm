import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { cedulaJce, consultarJce, enmascarar } from '@/lib/jce';
import { peticionDe } from '@/modulos/acceso/peticion';
import { registrarLog } from '@/modulos/perfil/registro';

export const runtime = 'nodejs';

/**
 * GET /api/pacientes/jce?cedula= — datos de la cédula en la JCE para registrar al paciente (docs/plan-jce.md).
 * Pide «Registrar pacientes», limita las consultas y deja cada una en la bitácora con la cédula enmascarada.
 */
export const GET = conAuth('puede_crear_pacientes', async (req, ctx) => {
  const c = cedulaJce(new URL(req.url).searchParams.get('cedula') ?? '');
  const r = await consultarJce(ctx.usuarioId, c);
  await registrarLog(ctx.usuarioId, 'consulta_jce', 'pacientes', `Consulta de la cédula ${enmascarar(c)} en la JCE: ${r.estado}`, peticionDe(req));
  return json(r, { headers: { 'Cache-Control': 'no-store, private' } });
});

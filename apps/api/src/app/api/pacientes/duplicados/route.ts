import { duplicadoQuery, tienePermiso } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { buscarDuplicados } from '@/modulos/pacientes/duplicados';

export const runtime = 'nodejs';

/** GET /api/pacientes/duplicados — aviso en vivo «ya existe» (verificar_duplicado): ver, crear o editar pacientes. */
export const GET = conAuth(null, async (req, { claims }) => {
  const puede = (['puede_ver_pacientes', 'puede_crear_pacientes', 'puede_editar_pacientes'] as const).some((x) => tienePermiso(claims.permisos, claims.rol, x));
  if (!puede) return json({ error: 'Sin permiso.' }, { status: 403 });
  const f = duplicadoQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  return json(await buscarDuplicados(f, f.excluir), { headers: { 'Cache-Control': 'no-store, private' } });
});

import { tienePermiso } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { anotarVista } from '@/modulos/acceso/vistas-clinicas';
import { ficha } from '@/modulos/pacientes/ficha';

export const runtime = 'nodejs';

/** GET /api/pacientes/:id/ficha — el expediente. Notas, indicaciones y documentos solo con su permiso. */
export const GET = conAuth<{ id: string }>('puede_ver_pacientes', async (req, { claims, usuarioId }, params) => {
  const t = (p: Parameters<typeof tienePermiso>[2]) => tienePermiso(claims.permisos, claims.rol, p);
  const d = await ficha(Number(params.id) || 0, { notas: t('puede_ver_evaluaciones'), indicaciones: t('puede_ver_indicaciones'), docs: t('puede_ver_documentos_legales') });
  if (d) await anotarVista(usuarioId, 'ficha_ver', Number(params.id), peticionDe(req));
  return d ? json(d, { headers: { 'Cache-Control': 'no-store, private' } }) : json({ error: 'El paciente no existe o está desactivado.' }, { status: 404 });
});

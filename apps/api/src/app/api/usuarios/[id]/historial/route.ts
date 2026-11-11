import { responderHistorial } from '@/modulos/perfil/historialRuta';
import { rutaAdmin } from '@/modulos/perfil/rutaAdmin';

export const runtime = 'nodejs';

/** GET /api/usuarios/:id/historial?modulo&desde&hasta[&exportar=csv|xls] — su historial (superadministrador). */
export const GET = rutaAdmin(async (req, { usuarioId, id, p }) => responderHistorial(req, id, usuarioId, p));

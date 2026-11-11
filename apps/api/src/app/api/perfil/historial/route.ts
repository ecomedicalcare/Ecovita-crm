import { responderHistorial } from '@/modulos/perfil/historialRuta';
import { rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/** GET /api/perfil/historial?modulo&desde&hasta[&exportar=csv|xls] — tu historial de actividad y su exportación. */
export const GET = rutaPerfil(async (req, { usuarioId, p }) => responderHistorial(req, usuarioId, usuarioId, p));

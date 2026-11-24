import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { datosMarco } from '@/modulos/marco/servicio';

export const runtime = 'nodejs';

/** GET /api/marco — marca de la clínica, contadores del menú y foto del usuario (includes/sidebar.php del CRM). */
export const GET = conAuth(null, async (_req, { usuarioId, claims }) => json(await datosMarco(usuarioId, claims)), { conPasosPendientes: '2fa' });

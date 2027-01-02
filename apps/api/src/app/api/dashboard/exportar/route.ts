import { conAuth } from '@/lib/auth/guard';
import { leerCon } from '@/lib/esquema';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exportarPanelSchema } from '@/modulos/marco/esquemas';
import { registrarLog } from '@/modulos/perfil/registro';

export const runtime = 'nodejs';

/**
 * POST /api/dashboard/exportar {desde, hasta, tipo?: 'instantanea' | 'impresion'} — el CSV o la instantánea del panel se arman en la pantalla con los datos que el usuario ya puede ver;
 * aquí solo queda en la bitácora quién exportó y qué período (docs/seguridad.md: exportaciones en la bitácora).
 */
export const POST = conAuth('puede_ver_dashboard', async (req, ctx) => {
  const i = await leerCon(req, exportarPanelSchema);
  const [accion, texto] = i.tipo === 'instantanea' ? ['compartir_instantanea', 'Compartió una instantánea del Dashboard']
    : i.tipo === 'impresion' ? ['imprimir', 'Imprimió el Dashboard'] : ['exportar_csv', 'Exportó el Dashboard a CSV'];
  await registrarLog(ctx.usuarioId, accion, 'dashboard', `${texto} (${i.desde} a ${i.hasta})`, peticionDe(req));
  return json({ ok: true });
});

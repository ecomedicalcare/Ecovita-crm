import { json } from '@/lib/http';
import { exportar, historial, logExportar } from '@/modulos/perfil/actividad';
import { rutaPerfil } from '@/modulos/perfil/ruta';

export const runtime = 'nodejs';

/**
 * GET /api/perfil/historial?modulo&desde&hasta[&exportar=csv|xls] — últimos 200 registros con los filtros; con
 * `exportar` devuelve el archivo (CSV con BOM o tabla HTML que abre Excel) y lo anota en el registro.
 */
export const GET = rutaPerfil(async (req, { usuarioId, p }) => {
  const u = new URL(req.url);
  const f = { modulo: u.searchParams.get('modulo') ?? undefined, desde: u.searchParams.get('desde') ?? undefined, hasta: u.searchParams.get('hasta') ?? undefined };
  const h = await historial(usuarioId, f);
  const formato = u.searchParams.get('exportar');
  if (formato !== 'csv' && formato !== 'xls') return json(h, { headers: { 'Cache-Control': 'no-store, private' } });
  await logExportar(usuarioId, formato, p);
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date());
  return new Response(exportar(h.registros, formato), {
    headers: {
      'Content-Type': formato === 'csv' ? 'text/csv; charset=utf-8' : 'application/vnd.ms-excel; charset=utf-8',
      'Content-Disposition': `attachment; filename="actividad_usuario_${usuarioId}_${hoy}.${formato}"`,
      'Cache-Control': 'no-store, private',
    },
  });
});

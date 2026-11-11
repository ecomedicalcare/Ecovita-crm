import { json } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { exportar, historial, logExportar } from './actividad';

/**
 * GET …/historial?modulo&desde&hasta[&exportar=csv|xls] de una cuenta: últimos 200 registros con los filtros; con
 * `exportar` devuelve el archivo (CSV con BOM o tabla HTML que abre Excel) y lo anota en el registro de quien exporta.
 */
export async function responderHistorial(req: Request, uid: number, actor: number, p: Peticion) {
  const u = new URL(req.url);
  const f = { modulo: u.searchParams.get('modulo') ?? undefined, desde: u.searchParams.get('desde') ?? undefined, hasta: u.searchParams.get('hasta') ?? undefined };
  const h = await historial(uid, f);
  const formato = u.searchParams.get('exportar');
  if (formato !== 'csv' && formato !== 'xls') return json(h, { headers: { 'Cache-Control': 'no-store, private' } });
  await logExportar(actor, uid, formato, p);
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date());
  return new Response(exportar(h.registros, formato), {
    headers: {
      'Content-Type': formato === 'csv' ? 'text/csv; charset=utf-8' : 'application/vnd.ms-excel; charset=utf-8',
      'Content-Disposition': `attachment; filename="actividad_usuario_${uid}_${hoy}.${formato}"`,
      'Cache-Control': 'no-store, private',
    },
  });
}

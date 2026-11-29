import { z } from 'zod';
import { conAuth } from '@/lib/auth/guard';
import { json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { exigirPg, exigirSuperadmin } from '@/modulos/migracion/acceso';
import { analizar, copiarLote, faltantesCsv, reintentar } from '@/modulos/migracion/archivos/copiar';
import { registrarLog } from '@/modulos/perfil/registro';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * des-1 · Archivos del CRM viejo → carpeta propia de Ecognia (solo superadmin).
 * GET: análisis por fuente. GET ?csv=faltantes: lo que no se pudo copiar (queda en la bitácora).
 */
export const GET = conAuth(null, async (req, ctx) => {
  exigirSuperadmin(ctx);
  exigirPg();
  if (new URL(req.url).searchParams.get('csv') === 'faltantes') {
    const { csv, n } = await faltantesCsv();
    await registrarLog(ctx.usuarioId, 'migracion_archivos_exportar', 'migracion', `Exportó la lista de archivos sin copiar (${n})`, peticionDe(req));
    return new Response(`﻿${csv}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="archivos-sin-copiar.csv"', 'Cache-Control': 'no-store, private' } });
  }
  return json(await analizar(), { headers: { 'Cache-Control': 'no-store, private' } });
});

/** POST { accion: 'copiar', fuente } copia un lote · { accion: 'reintentar' } vuelve a poner en cola lo faltante. */
export const POST = conAuth(null, async (req, ctx) => {
  exigirSuperadmin(ctx);
  exigirPg();
  const b = z.discriminatedUnion('accion', [
    z.object({ accion: z.literal('copiar'), fuente: z.enum(['carpeta', 'web']) }),
    z.object({ accion: z.literal('reintentar') }),
  ]).parse(await req.json().catch(() => ({})));
  if (b.accion === 'reintentar') {
    const n = await reintentar();
    await registrarLog(ctx.usuarioId, 'migracion_archivos_reintentar', 'migracion', `Volvió a poner en cola ${n} archivos sin copiar`, peticionDe(req));
    return json({ enCola: n });
  }
  const r = await copiarLote(b.fuente, ctx.usuarioId);
  await registrarLog(ctx.usuarioId, 'migracion_archivos', 'migracion',
    `Archivos del CRM (${b.fuente}): ${r.copiados} copiados, ${r.reusados} repetidos, ${r.faltantes} faltantes, ${r.rechazados} rechazados`, peticionDe(req));
  return json(r);
});

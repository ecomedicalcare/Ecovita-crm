import { resumenError } from '@/lib/http';
import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { correrRecordatorios } from '@/modulos/agenda/avisos/programados';
import { escalarCriticos } from '@/modulos/pacs/informe/criticoEscalar';
import { resumenDiario } from '@/modulos/agenda/avisos/resumenDiario';
import { recordatorioPacs } from '@/modulos/pacs/retencion/recordatorio';
import { purgar } from '@/modulos/eco/registro';
import { renovarToken } from '@/modulos/conversaciones/ajustes';
import { purgarConversaciones } from '@/modulos/conversaciones/datos';
import { respaldarYCopiar } from '@/modulos/respaldos/programado';
import { despachar, enviarResumenHora } from '@/modulos/avisos/cola';
import { cierreSiToca } from '@/modulos/avisos/cierre-enviar';
import { encolarIrregularidadesPonche } from '@/modulos/avisos/eventos-ponche';
import { encolarSeguridad } from '@/modulos/avisos/eventos-seguridad';
import { sellarBitacora } from '@/modulos/avisos/sello-bitacora';

export const runtime = 'nodejs';

/**
 * POST /api/cron/agenda — tarea programada de la Agenda (= cron-recordatorios-agenda.php) y del recordatorio de PACS. La llama el programador del
 * servidor cada 30 min con el encabezado «X-Cron-Key: <CRON_SECRET>». Sin CRON_SECRET en el .env la ruta no existe.
 * Además, nada se envía mientras el interruptor «envíos automáticos de Ecognia» esté apagado (hasta el corte).
 */
const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function POST(req: Request) {
  const clave = env().CRON_SECRET;
  if (!clave || !igual(req.headers.get('x-cron-key') ?? '', clave)) return NextResponse.json({ error: 'No encontrado.' }, { status: 404 });
  try {
    const recordatorios = await correrRecordatorios();
    const resumen = await resumenDiario().catch((e: unknown) => ({ ok: false, msg: `Resumen diario: ${(e as Error).message}` }));
    const pacs = await recordatorioPacs().catch((e: unknown) => ({ ok: false, msg: `PACS: ${(e as Error).message}` }));
    // av-1: reintenta la bandeja de avisos y manda el resumen de la hora que terminó
    // av-5 y av-6: lo que se lee del ponche y de la bitácora entra a la bandeja antes de repartirla
    await sellarBitacora().catch((e: unknown) => console.error('[cron bitácora]', resumenError(e)));
    const leidos = await Promise.all([encolarIrregularidadesPonche(), encolarSeguridad()].map((x) => x.catch((e: unknown) => { console.error('[cron avisos]', (e as Error).message); return 0; })));
    const avisos = await despachar(200).then((d) => ({ ...d, ponche: leidos[0], seguridad: leidos[1] })).then(async (d) => ({ ...d, hora: await enviarResumenHora(), cierre: await cierreSiToca() })).catch((e: unknown) => ({ ok: false, msg: `Avisos: ${(e as Error).message}` }));
    const criticos = await escalarCriticos().catch((e: unknown) => ({ ok: false, msg: `PACS críticos: ${(e as Error).message}` }));
    // res-1: también despierta el respaldo del día y su copia en OneDrive. No se espera: puede tardar más que la petición
    void respaldarYCopiar();
    // eco-1: las preguntas a Eco se borran a los 90 días
    await purgar().catch((e: unknown) => console.error('[cron eco]', resumenError(e)));
    // eco-8b: las conversaciones también; y el token de Instagram se renueva solo
    await purgarConversaciones().catch((e: unknown) => console.error('[cron conversaciones]', resumenError(e)));
    await renovarToken().catch((e: unknown) => console.error('[cron instagram]', resumenError(e)));
    return NextResponse.json({ ...recordatorios, resumen, pacs, criticos, avisos }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[cron agenda]', resumenError(e));
    return NextResponse.json({ ok: false, error: 'Falló la tarea programada.' }, { status: 500 });
  }
}

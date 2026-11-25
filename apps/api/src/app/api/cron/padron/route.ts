import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { resumenError } from '@/lib/http';
import { importarPadron } from '@/modulos/fiscal/padron';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** POST /api/cron/padron — actualiza el padrón de RNC de la DGII (fin-5a). El programador del servidor la llama una vez por semana con «X-Cron-Key: <CRON_SECRET>». */
const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function POST(req: Request) {
  const clave = env().CRON_SECRET;
  if (!clave || !igual(req.headers.get('x-cron-key') ?? '', clave)) return NextResponse.json({ error: 'No encontrado.' }, { status: 404 });
  try { return NextResponse.json(await importarPadron(null, 'descarga', null, null), { headers: { 'Cache-Control': 'no-store' } }); }
  catch (e) { console.error('[cron padron]', resumenError(e)); return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}

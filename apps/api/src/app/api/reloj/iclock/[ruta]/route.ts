import { resumenError } from '@/lib/http';
import { iclock } from '@/modulos/ponche/adms';

export const runtime = 'nodejs';

/**
 * /iclock/:ruta (llega aquí por el rewrite de next.config) — relojes ADMS de ZKTeco y compatibles (pon-3a). Pública a
 * propósito: el reloj no tiene sesión; se reconoce por su número de serie registrado en Configuraciones › Nómina y personal › Relojes y su IP.
 */
type C = { params: Promise<{ ruta: string }> };
const manejar = async (req: Request, ctx: C) => {
  try { return await iclock(req, (await ctx.params).ruta); } catch (e) {
    console.error('[iclock]', resumenError(e));
    return new Response('ERROR', { status: 500, headers: { 'Content-Type': 'text/plain' } });
  }
};
export const GET = manejar;
export const POST = manejar;

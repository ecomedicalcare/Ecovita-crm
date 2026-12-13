import { DOCUMENTOS, paginaConVistaPrevia, type TipoPagina } from '@/modulos/marco/vistaPrevia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/publico/pagina/<reservar|mi-cita|validar>[/<documento>] — og-1. Va por segmentos (no por ?p=): en la ruta,
 * req.url trae la dirección original del rewrite. Llega por un rewrite de next.config desde
 * /reservar, /mi-cita y /validar/<documento>: es la misma página de la SPA con las etiquetas de la vista previa del enlace.
 */
const TIPOS: TipoPagina[] = ['reservar', 'mi-cita', 'validar'];

export async function GET(_req: Request, { params }: { params: Promise<{ partes: string[] }> }) {
  const [p, d = ''] = (await params).partes as [TipoPagina, string?];
  const t: TipoPagina = TIPOS.includes(p) ? p : 'reservar';
  try {
    const html = await paginaConVistaPrevia(t, d, t === 'validar' ? (d in DOCUMENTOS ? `/validar/${d}` : '/validar') : `/${t}`);
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } });
  } catch {
    return new Response('No se pudo abrir la página.', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
}

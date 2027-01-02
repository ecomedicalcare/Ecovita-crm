import { ORIGENES_TICKET, tienePermiso, type OrigenTicket, type PermisoPedido } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { leerCon } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { ticketSchema } from '@/modulos/visitas/esquemas';
import { emitirTicket } from '@/modulos/visitas/ticket';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** qr-2a (V5): el ticket se pide desde la cita, la indicación, el estudio, el certificado o la evaluación; cada uno con su permiso. */
const PERMISO: Record<OrigenTicket, PermisoPedido> = {
  cita: 'puede_ver_citas', indicacion: 'puede_imprimir_indicaciones', pacs: 'puede_ver_pacs', certificado: 'puede_ver_certificados', evaluacion: 'puede_ver_evaluaciones',
  factura: 'puede_ver_facturas', // qr-3: sale solo al cobrar (Agenda, POS, Ventas) y desde la factura
};

/** POST /api/visitas/ticket — imprime (o reimprime, con `reimprimir`) el ticket de acceso de la visita con una clave nueva; `auto` al cobrar. */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  if (accion !== 'ticket') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  const i = await leerCon(req, ticketSchema);
  const origen = ORIGENES_TICKET.find((o) => o === i.origen);
  if (!origen) throw new HttpError(400, 'Falta de dónde sacar el ticket.', 'origen');
  if (!tienePermiso(ctx.claims.permisos, ctx.claims.rol, PERMISO[origen])) throw new HttpError(403, 'No tienes permiso para imprimir este ticket.', 'sin_permiso');
  if (!i.id) throw new HttpError(404, 'No se encontró de dónde sacar el ticket.', 'no_encontrado');
  return json(await emitirTicket({ uid: ctx.usuarioId }, origen, i.id, new URL(req.url).origin, peticionDe(req), { auto: i.auto, reimprimir: i.reimprimir }), SIN_CACHE);
});

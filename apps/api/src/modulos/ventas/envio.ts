import type { EnvioVenta } from '@ecovita/shared';
import { permitir } from '@/lib/limites';
import { ej } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { correo, e164, whatsapp } from '../agenda/avisos/canales';
import { baseUrl } from '../docmed/envio';
import { registrarLog } from '../perfil/registro';
import { err, exigir, s, type Quien } from './comun';
import { leerVenta } from './leer';
import { correoPublicado } from '../correos-motor/enviar';
import { cabeceraCorreo } from '../marco/identidad';

/**
 * Enviar la factura o la cotización al cliente (fin-4b) por los proveedores del Communication Hub: correo con el PDF
 * adjunto (lo arma la web) y el enlace de validación; WhatsApp por la API si está configurada o, si no, wa.me con el
 * mensaje listo. Plantillas editables en Configuraciones › Finanzas › Facturación (fin-4c). Cada intento queda en ventas.envios.
 */
export const VT_DEF: Record<string, string> = {
  fact_envio_asunto: '{documento} {numero} — {centro}',
  fact_envio_cuerpo: 'Hola {cliente}:\n\nLe compartimos su {documento} {numero} por {total}.{vence}\n\nPuede verla y descargarla aquí: {enlace}\n\nGracias por su confianza.\n{centro}\n{telefono_centro}',
  fact_envio_wa: 'Hola {cliente} 👋\nLe compartimos su *{documento} {numero}* de {centro} por *{total}*.{vence}\n\n📄 Véala y descárguela aquí: {enlace}',
};
const plantilla = async (k: string) => (await cfgTexto(k, VT_DEF[k]!)) || VT_DEF[k]!;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const dinero = (n: number, m: string) => `${m === 'DOP' ? 'RD$' : m} ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function enviarVenta(q: Quien, i: Record<string, unknown>, p: Peticion, origen: string): Promise<{ ok: true; mensaje: string; abrir: string | null }> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para enviar facturas.');
  const d = await leerVenta(q, Number(i.id) || 0), canal = s(i.canal);
  if (canal !== 'email' && canal !== 'whatsapp') throw err('Elige correo o WhatsApp.');
  if (d.estado === 'borrador') throw err('Emite la factura antes de enviarla.');
  if (d.estado === 'anulada') throw err('El documento está anulado: no se envía.');
  // El correo sale con la cuenta de la clínica: 30 envíos por persona y hora para no caer en listas de spam (auditoría 2026-11)
  if (canal === 'email' && !(await permitir(`envio_venta:${q.uid}`, 30, 3600))) throw err('Enviaste 30 correos en la última hora. Espera un poco antes de seguir.', 429, 'limite');
  const destino = s(i.destino).trim() || (canal === 'email' ? d.cliente_correo : d.cliente_telefono);
  if (!destino) throw err(canal === 'email' ? 'El cliente no tiene correo: escríbelo.' : 'El cliente no tiene teléfono: escríbelo.');
  const enlace = `${baseUrl(origen)}/validar/factura?token=${d.token}`, cot = d.tipo === 'cotizacion';
  const v: Record<string, string> = {
    '{cliente}': d.cliente_nombre, '{documento}': cot ? 'cotización' : 'factura', '{numero}': d.ncf ? `${d.numero} (NCF ${d.ncf})` : d.numero, '{total}': dinero(d.total, d.moneda),
    '{vence}': d.vence && !['pagada', 'aceptada'].includes(d.estado) ? (cot ? ` Válida hasta el ${d.vence.split('-').reverse().join('/')}.` : ` Vence el ${d.vence.split('-').reverse().join('/')}.`) : '',
    '{enlace}': enlace, '{centro}': await cfgTexto('clinic_name', 'Ecognia'), '{telefono_centro}': await cfgTexto('clinic_phone', ''),
  };
  const render = (t: string) => Object.entries(v).reduce((x, [k, y]) => x.replaceAll(k, y), t).replace(/^./, (c) => c.toUpperCase());
  const pub = await correoPublicado(cot ? 'cotizacion' : 'factura', v, '#1e3a8a'); // doc-5a: el correo publicado en Plantillas › Correos manda
  let r: { ok: boolean; destino: string; detalle: string; msg: string; abrir?: string };
  if (canal === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) throw err('Correo inválido.');
    const txt = pub?.texto ?? render(await plantilla('fact_envio_cuerpo'));
    const html = pub?.html ?? `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#0f172a;max-width:560px"><div style="height:5px;background:#1e3a8a;border-radius:3px;margin-bottom:14px"></div>${await cabeceraCorreo()}${esc(txt).replace(/\n/g, '<br>').replaceAll(esc(enlace), `<a href="${esc(enlace)}">${esc(enlace)}</a>`)}</div>`;
    const pdf = s(i.pdf), b = /^[A-Za-z0-9+/=]+$/.test(pdf) ? Buffer.from(pdf, 'base64') : null;
    const adj = (!pub || pub.adjunto) && b && b.length > 100 && b.length < 8_000_000 && b.subarray(0, 5).toString() === '%PDF-' ? [{ filename: `${d.numero}.pdf`, content: b, contentType: 'application/pdf' }] : [];
    const x = await correo(destino, d.cliente_nombre, pub?.asunto || render(await plantilla('fact_envio_asunto')), html, txt, adj);
    r = x.ok ? { ok: true, destino, detalle: adj.length ? 'Enviado con PDF' : 'Enviado', msg: `Correo enviado a ${destino}.` } : { ok: false, destino, detalle: x.error ?? 'error', msg: `No se pudo enviar el correo: ${x.error ?? 'error'}` };
  } else {
    const tel = e164(destino);
    if (!tel) throw err('Teléfono inválido para WhatsApp.');
    const txt = pub?.whatsapp || render(await plantilla('fact_envio_wa'));
    const api = !!(await cfgTexto('whatsapp_api_token')).trim() && !!(await cfgTexto('whatsapp_phone_number_id')).trim();
    r = api && (await whatsapp(null, tel, {}, 'factura', txt)).ok ? { ok: true, destino: tel, detalle: 'API', msg: `WhatsApp enviado a ${tel}.` }
      : { ok: true, destino: tel, detalle: 'Abierto en WhatsApp', msg: 'WhatsApp abierto con el mensaje listo: solo pulsa enviar.', abrir: `https://wa.me/${tel.slice(1)}?text=${encodeURIComponent(txt)}` };
  }
  await ej(`INSERT INTO ventas.envios (documento_id, canal, destino, ok, detalle, creado_por) VALUES (:id, :c, :d, :ok, :det, :u)`, { id: d.id, c: canal, d: r.destino, ok: r.ok, det: r.detalle, u: q.uid });
  if (!r.ok) throw err(r.msg, 422, 'envio');
  await registrarLog(q.uid, 'enviar_factura', 'ventas', `Envió ${cot ? 'la cotización' : 'la factura'} ${d.numero} por ${canal === 'email' ? 'correo' : 'WhatsApp'} a ${r.destino}`, p, { referencia: d.id });
  return { ok: true, mensaje: r.msg, abrir: r.abrir ?? null };
}
export type { EnvioVenta };

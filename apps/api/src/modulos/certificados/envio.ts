import { ej, uno } from '@/lib/pg';
import { topeEnvios } from '@/lib/tope-envios';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { correo, e164, whatsapp } from '../agenda/avisos/canales';
import { baseUrl } from '../docmed/envio';
import { correoCertHtml, rellenar, rutaValidar } from '@ecovita/shared';
import { plantillaCorreo, variables } from './apostilla';
import { err, exigir, log, puede, type Quien } from './comun';
import { exigirEntregaCert } from './emision';
import { cabeceraCorreo } from '../marco/identidad';
import { correoPublicado } from '../correos-motor/enviar';

/** Primer nombre (para {nombre} del correo). */
const s1 = (v: string | null | undefined) => String(v ?? '').trim().split(/\s+/)[0] ?? '';

/**
 * Envío del certificado (enviarCorreoConCertificado / enviarWhatsAppConCertificado): correo con el PDF adjunto (lo arma el
 * navegador con el mismo diseño) y WhatsApp con el enlace de validación. Cada intento queda en certificado_envios.
 */
type I = Record<string, unknown>;
async function registrar(id: number, canal: 'correo' | 'whatsapp', destino: string, ok: boolean, detalle: string, uid: number) {
  await ej(`INSERT INTO documentos.certificado_envios (certificado_id, canal, destino, ok, detalle, enviado_por, creado_en) VALUES (:id, :c, :d, :ok, :x, :u, now())`,
    { id, c: canal, d: destino.slice(0, 180), ok, x: detalle.slice(0, 255), u: uid });
}

export async function enviar(q: Quien, i: I, p: Peticion, origen: string) {
  exigir(puede(q, 'puede_ver_certificados'));
  const id = Number(i.cert_id) || 0, canal = i.canal === 'whatsapp' ? 'whatsapp' : 'correo';
  if (!id) throw err('ID inválido.');
  const c = await uno<{ n: string; tok: string; t: string; fe: string; dest: string | null; pn: string; pa: string; email: string | null; tel: string | null; estado: string }>(`SELECT c.numero_certificado AS n, c.qr_token AS tok, c.estado, c.tipo_certificado AS t, c.fecha_emision::date::text AS fe, c.destino_pais AS dest,
      p.nombre AS pn, coalesce(p.apellido, '') AS pa, p.email, p.telefono AS tel FROM documentos.certificados c JOIN clinico.pacientes p ON p.id = c.paciente_id WHERE c.id = :id AND c.deleted_at IS NULL`, { id });
  if (!c) throw err('Certificado no encontrado.', 404, 'no_encontrado');
  if (c.estado === 'anulado') throw err('El certificado está anulado: no se puede enviar.');
  await exigirEntregaCert(q, id, p); // fin-13d (D1, D6, D10): el borrador no sale; lo retenido por el cobro, tampoco
  const destino = String(i.destino ?? '').trim() || (canal === 'correo' ? c.email ?? '' : c.tel ?? '');
  if (!destino) throw err(canal === 'correo' ? 'El paciente no tiene correo registrado. Indícalo manualmente.' : 'El paciente no tiene teléfono registrado. Indícalo manualmente.');
  const link = `${baseUrl(origen)}${rutaValidar('certificado', String(c.tok))}`;
  await topeEnvios(q.uid, 'certificados');
  let r: { ok: boolean; msg: string; detalle: string; abrir?: string };
  if (canal === 'correo') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) throw err(`El correo del paciente no es válido: ${destino}`);
    const pdf = String(i.pdf ?? ''), b = /^[A-Za-z0-9+/=]+$/.test(pdf) ? Buffer.from(pdf, 'base64') : null;
    if (!b || b.length < 500 || b.length > 8_000_000 || b.subarray(0, 5).toString() !== '%PDF-') throw err('No se pudo preparar el PDF del certificado.');
    // Plantilla de Plantillas › Certificados (antes el texto estaba fijo en el código)
    // doc-5a: con un correo publicado en Plantillas › Correos sale ese; si no, el de siempre
    const pl = await plantillaCorreo(), v = await variables(c, origen), pub = await correoPublicado('certificado', { ...v, nombre: s1(c.pn) });
    const adj = !pub || pub.adjunto ? [{ filename: `Certificado_${c.n}.pdf`, content: b, contentType: 'application/pdf' }] : [];
    const x = pub ? await correo(destino, v.paciente, pub.asunto, pub.html, pub.texto, adj)
      : await correo(destino, v.paciente, rellenar(pl.asunto, v), `${await cabeceraCorreo()}${correoCertHtml(pl.cuerpo, v, false)}`, `${rellenar(pl.cuerpo, v)}\n\n${v.enlace}`, adj);
    r = x.ok ? { ok: true, msg: `Certificado enviado a ${destino}`, detalle: 'Enviado correctamente' } : { ok: false, msg: `Error al enviar: ${x.error ?? 'error'}`, detalle: x.error ?? 'error' };
  } else {
    const tel = e164(destino);
    if (!tel) throw err('Teléfono inválido para WhatsApp.');
    const pub = await correoPublicado('certificado', { ...(await variables(c, origen)), nombre: s1(c.pn) });
    const msg = pub?.whatsapp || `Hola ${c.pn}, su certificado médico ${c.n} ya está disponible. Puede verlo y descargarlo aquí: ${link}`;
    const api = !!(await cfgTexto('whatsapp_api_token')).trim() && !!(await cfgTexto('whatsapp_phone_number_id')).trim();
    if (i.lote && !api) throw err('El envío en lote por WhatsApp necesita la API de WhatsApp (Configuraciones → Notificaciones).', 422, 'sin_api');
    if (api && (await whatsapp(null, tel, {}, 'certificado', msg)).ok) r = { ok: true, msg: `Enviado por WhatsApp a ${tel}`, detalle: 'API' };
    else r = { ok: true, msg: 'WhatsApp abierto con el mensaje listo: solo pulsa enviar.', detalle: 'Abierto en WhatsApp', abrir: `https://wa.me/${tel.slice(1)}?text=${encodeURIComponent(msg)}` };
  }
  await registrar(id, canal, destino, r.ok, r.detalle, q.uid);
  await log(q, canal === 'correo' ? 'enviar_correo_certificado' : 'enviar_whatsapp_certificado', `Envío por ${canal === 'correo' ? 'correo' : 'WhatsApp'} del certificado #${id} a ${destino}: ${r.ok ? 'OK' : `FALLÓ — ${r.msg}`}`, p, id);
  if (!r.ok) throw err(r.msg, 422, 'envio');
  return { ok: true, msg: r.msg, abrir: r.abrir ?? null };
}

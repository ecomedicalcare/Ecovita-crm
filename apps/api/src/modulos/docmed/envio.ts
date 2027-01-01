import type { CanalEnvio, CanalesEnvio, DatosEnvio, EnvioHist, EnvioUltimo, RespEnvio } from '@ecovita/shared';
import { rutaValidar } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import { topeEnvios } from '@/lib/tope-envios';
import { env } from '@/lib/env';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { correo, e164, sms, whatsapp } from '../agenda/avisos/canales';
import { EDAD, JOIN_MED, err, exigir, log, puede, vigDefecto, type Quien } from './comun';
import { tipoDoc } from './tipos';
import { fmtCedula, vigencia } from './util';
import { cabeceraCorreo } from '../marco/identidad';
import { correoPublicado } from '../correos-motor/enviar';

/**
 * Enviar al paciente: correo con el PDF adjunto y el enlace, WhatsApp (API si está
 * configurada; si no, wa.me con el mensaje listo) y SMS (Twilio; si no, la app de mensajes). Plantillas y doble
 * confirmación de recetas en Configuraciones (claves im_envio_*). Cada intento queda en documentos.indicacion_envios.
 */
export const IM_DEF: Record<string, string> = {
  im_envio_email_on: '1', im_envio_email_pdf: '1', im_envio_email_asunto: '{titulo} {numero} — {centro}',
  im_envio_email_cuerpo: 'Hola {nombre}:\n\nLe compartimos su {titulo} ({numero}), emitida el {fecha} por {medico}.\n\nPuede descargarla aquí: {enlace}\nEs válida hasta el {vence}. Para comprobar que es auténtica, escanee el QR del documento o abra: {validar}\n\nAtentamente,\n{centro}\n{telefono_centro}',
  im_envio_wa_on: '1', im_envio_wa_texto: 'Hola {nombre} 👋\nLe compartimos su *{titulo}* ({numero}) de {centro}.\n\n📄 Descárguela aquí: {enlace}\n✅ Válida hasta el {vence}.',
  im_envio_sms_on: '1', im_envio_sms_texto: '{centro}: {nombre}, su {titulo} {numero} está lista. Descárguela: {enlace}',
  im_envio_receta_doble: '1', im_envio_tutor: '1',
  im_recibo_papel: '80', im_recibo_titulo: 'Ticket de acceso', im_recibo_cedula: '1', im_recibo_edad: '1', im_recibo_medico: '1', im_recibo_docs: '1',
  im_recibo_sello: '1', im_recibo_mensaje: 'Escanee el código para ver y descargar sus documentos.', im_recibo_pie: 'Gracias por su confianza', im_recibo_qr: 'validar', im_recibo_al_cobrar: '1',
};
export const imCfg = async (k: string) => (await cfgTexto(k, IM_DEF[k] ?? '')) || (IM_DEF[k] ?? '');
const on = async (k: string) => (await imCfg(k)) === '1';
const render = (t: string, v: Record<string, string>) => Object.entries(v).reduce((s, [k, x]) => s.replaceAll(k, x), t);
const dmy = (f: string | null | undefined) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '');

/** Dirección pública de Ecognia (APP_URL; si falta, la del pedido). Los enlaces llevan a la validación pública del QR. */
export const baseUrl = (origen: string) => (env().APP_URL || origen).replace(/\/+$/, '');

export async function canales(): Promise<CanalesEnvio> {
  const e = env();
  const smtp = !!((await cfgTexto('smtp_host', e.MAIL_HOST)) || e.MAIL_HOST);
  const api = !!(await cfgTexto('whatsapp_api_token')).trim() && !!(await cfgTexto('whatsapp_phone_number_id')).trim();
  const tw = !!(await cfgTexto('twilio_account_sid')) && !!(await cfgTexto('twilio_auth_token')) && !!(await cfgTexto('twilio_from_number'));
  return { email: { on: await on('im_envio_email_on'), listo: smtp }, whatsapp: { on: await on('im_envio_wa_on'), listo: true, api }, sms: { on: await on('im_envio_sms_on'), listo: tw } };
}

/** Documento + paciente (con su tutor si es menor) + médico + grupo + enlaces + variables de las plantillas. */
export async function datosDoc(id: number, origen: string) {
  const d = await uno<Record<string, unknown>>(`SELECT i.id::int, i.numero_indicacion, coalesce(i.tipo, 'general') AS tipo, i.estado, i.grupo, i.qr_token, i.paciente_id::int,
      i.fecha_emision::text AS fe, i.fecha_vencimiento::text AS fv, i.dias_vigencia, p.nombre AS pn, p.apellido AS pa, p.cedula AS pc, p.pasaporte AS pp, p.email AS pe, p.telefono AS pt,
      p.codigo AS pcod, p.es_menor, p.tutor_nombre, p.tutor_parentesco, p.tutor_telefono, ${EDAD('p.fecha_nacimiento')} AS edad,
      coalesce(nullif(trim(coalesce(med.nombre,'') || ' ' || coalesce(med.apellido,'')), ''), au.nombre, '') AS mn, coalesce(med.sexo, 'M') AS ms
    FROM documentos.indicaciones i JOIN clinico.pacientes p ON p.id = i.paciente_id ${JOIN_MED} WHERE i.id = :id AND i.deleted_at IS NULL`, { id });
  if (!d) return null;
  const T = await tipoDoc(String(d.tipo));
  const vig = vigencia({ dias_vigencia: d.dias_vigencia, fecha_emision: d.fe, fecha_vencimiento: d.fv, estado: d.estado }, await vigDefecto());
  const meds = await sel<{ n: string; ctrl: boolean }>(`SELECT trim(nombre_medicamento || ' ' || coalesce(concentracion, '')) AS n, coalesce(es_controlado, false) AS ctrl
    FROM documentos.indicacion_medicamentos WHERE indicacion_id = :id AND deleted_at IS NULL ORDER BY orden, id`, { id });
  const grupo = d.grupo ? await Promise.all((await sel<{ id: number; numero_indicacion: string; tipo: string }>(`SELECT id::int, numero_indicacion, coalesce(tipo, 'general') AS tipo
    FROM documentos.indicaciones WHERE grupo = :g AND paciente_id = :p AND estado <> 'anulada' AND deleted_at IS NULL ORDER BY id`, { g: d.grupo, p: d.paciente_id }))
    .map(async (g) => ({ id: g.id, numero: g.numero_indicacion, titulo: (await tipoDoc(g.tipo)).titulo }))) : [];
  const edad = d.edad == null ? null : Number(d.edad), menor = edad != null ? edad < 18 : !!d.es_menor;
  const tok = String(d.qr_token ?? ''), base = baseUrl(origen);
  const enlace = tok ? `${base}${rutaValidar('indicacion', tok)}?descargar=1` : '', validar = tok ? `${base}${rutaValidar('indicacion', tok)}` : '';
  const nombre = `${d.pn ?? ''} ${d.pa ?? ''}`.trim(), medico = `${d.ms === 'F' ? 'Dra.' : 'Dr.'} ${d.mn ?? ''}`.trim();
  const vars: Record<string, string> = {
    '{nombre}': String(d.pn ?? '').trim().split(/\s+/)[0] ?? '', '{paciente}': nombre, '{titulo}': T.titulo, '{numero}': String(d.numero_indicacion ?? ''),
    '{fecha}': dmy(d.fe as string), '{vence}': dmy(vig.vence), '{medico}': medico, '{centro}': await cfgTexto('clinic_name', 'Ecognia'),
    '{telefono_centro}': await cfgTexto('clinic_phone', ''), '{enlace}': enlace, '{validar}': validar,
  };
  return {
    id, numero: String(d.numero_indicacion ?? ''), tipo: String(d.tipo), T, estado: String(d.estado ?? 'activa'), vig, fecha: String(d.fe ?? ''), grupo, tok, enlace, validar, vars, medico,
    meds: meds.map((m) => m.n), controlado: meds.some((m) => m.ctrl),
    paciente: { id: Number(d.paciente_id), nombre, cedula: fmtCedula(d.pc), pasaporte: String(d.pp ?? ''), email: String(d.pe ?? ''), telefono: String(d.pt ?? ''), edad, menor,
      codigo: String(d.pcod ?? ''), tutor: menor && d.tutor_nombre ? { nombre: String(d.tutor_nombre), parentesco: (d.tutor_parentesco as string) ?? null, telefono: String(d.tutor_telefono ?? '') } : null },
  };
}
type Doc = NonNullable<Awaited<ReturnType<typeof datosDoc>>>;
const esReceta = (d: Doc) => d.tipo === 'receta' || d.meds.length > 0;

export async function datosEnvio(id: number, origen: string): Promise<DatosEnvio> {
  const d = await datosDoc(id, origen);
  if (!d) throw err('Documento no encontrado.', 404, 'no_encontrado');
  const p = d.paciente, tutor = !!p.tutor && (await on('im_envio_tutor')) && !!p.tutor.telefono;
  const pub = await correoPublicado('indicacion', d.vars, d.T.color); // doc-5a: el correo publicado en Plantillas › Correos manda
  const historial = await sel<EnvioHist>(`SELECT e.canal, coalesce(e.destino, '') AS destino, coalesce(e.estado, 'ok') AS estado, e.detalle, e.creado_en::text, u.nombre AS por
    FROM documentos.indicacion_envios e LEFT JOIN seguridad.usuarios u ON u.id = e.enviado_por WHERE e.indicacion_id = :id AND e.deleted_at IS NULL ORDER BY e.id DESC LIMIT 6`, { id });
  return {
    doc: { id, numero: d.numero, tipo: d.tipo, titulo: d.T.titulo, color: d.T.color, simbolo: d.T.simbolo, estado: d.estado, vig: d.vig, controlado: d.controlado, meds: d.meds, receta: esReceta(d) },
    paciente: { nombre: p.nombre, email: p.email, telefono: tutor ? p.tutor!.telefono : p.telefono, telefono_pac: p.telefono, menor: p.menor, tutor: p.tutor },
    mensajes: { asunto: pub?.asunto || render(await imCfg('im_envio_email_asunto'), d.vars), email: pub?.texto || render(await imCfg('im_envio_email_cuerpo'), d.vars),
      whatsapp: pub?.whatsapp || render(await imCfg('im_envio_wa_texto'), d.vars), sms: pub?.sms || render(await imCfg('im_envio_sms_texto'), d.vars) },
    pdf_adjunto: pub ? pub.adjunto : await on('im_envio_email_pdf'), enlace: d.enlace, validar: d.validar, canales: await canales(), doble: await on('im_envio_receta_doble'), historial,
  };
}

async function registrar(id: number, canal: CanalEnvio, destino: string, ok: boolean, detalle: string, uid: number) {
  await ej(`INSERT INTO documentos.indicacion_envios (indicacion_id, canal, destino, estado, detalle, enviado_por, creado_en) VALUES (:id, :c, :d, :e, :x, :u, now())`,
    { id, c: canal, d: destino.slice(0, 180), e: ok ? 'ok' : 'error', x: detalle.slice(0, 255), u: uid });
}

/** Último envío correcto de cada documento y cuántos lleva. */
export async function ultimos(ids: number[]): Promise<Map<number, EnvioUltimo>> {
  const m = new Map<number, EnvioUltimo>();
  if (!ids.length) return m;
  for (const r of await sel<{ id: number; canal: CanalEnvio; destino: string; fecha: string; n: number }>(`SELECT DISTINCT ON (indicacion_id) indicacion_id::int AS id, canal, coalesce(destino, '') AS destino,
      creado_en::text AS fecha, count(*) OVER (PARTITION BY indicacion_id)::int AS n FROM documentos.indicacion_envios
      WHERE estado = 'ok' AND deleted_at IS NULL AND indicacion_id IN (:ids) ORDER BY indicacion_id, id DESC`, { ids })) m.set(r.id, { canal: r.canal, destino: r.destino, fecha: r.fecha, n: r.n });
  return m;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Envía por un canal (indicaciones-actions.php «enviar»). `pdf`: el PDF en base64 que arma el navegador con el diseño del CRM. */
export async function enviar(q: Quien, i: Record<string, unknown>, p: Peticion, origen: string): Promise<RespEnvio> {
  exigir(puede(q, 'puede_imprimir_indicaciones') || puede(q, 'puede_ver_indicaciones'));
  const d = await datosDoc(Number(i.id) || 0, origen);
  if (!d) throw err('Documento no encontrado.', 404, 'no_encontrado');
  const canal = String(i.canal ?? '') as CanalEnvio;
  if (!['email', 'whatsapp', 'sms'].includes(canal)) throw err('Canal no válido.');
  const c = await canales();
  if (!c[canal].on) throw err('Este canal está apagado en Configuración › Indicación médica.');
  if (d.estado === 'anulada') throw err('El documento está anulado: no se puede enviar.');
  if (d.vig.estado === 'vencida') throw err('El documento está vencido: el enlace de descarga ya no funciona. Emite uno nuevo con «Repetir».');
  const rx = esReceta(d);
  if (rx && (await on('im_envio_receta_doble')) && Number(i.confirmar) !== 2) throw err('Las recetas piden doble confirmación antes de enviarse.', 409, 'doble');
  let destino = String(i.destino ?? '').trim();
  if (!destino) destino = canal === 'email' ? d.paciente.email : d.paciente.telefono;
  if (!destino) throw err(canal === 'email' ? 'El paciente no tiene correo: escríbelo.' : 'El paciente no tiene teléfono: escríbelo.');
  await topeEnvios(q.uid, 'docmed');
  const r = await despachar(d, canal, destino, String(i.pdf ?? ''), c.whatsapp.api);
  await registrar(d.id, canal, r.destino, r.ok, r.detalle, q.uid);
  if (!r.ok) throw err(r.msg, 422, 'envio');
  await log(q, 'enviar', `${d.numero} por ${canal} a ${r.destino}${rx ? ' (receta, doble confirmación)' : ''}`, p, d.id);
  return { ok: true, msg: r.msg, abrir: r.abrir ?? null, envio: (await ultimos([d.id])).get(d.id) ?? null };
}

async function despachar(d: Doc, canal: CanalEnvio, destino: string, pdf: string, waApi: boolean) {
  const v = d.vars, pub = await correoPublicado('indicacion', v, d.T.color);
  if (canal === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) throw err('Correo inválido.');
    const txt = pub?.texto ?? render(await imCfg('im_envio_email_cuerpo'), v);
    let html = esc(txt).replace(/\n/g, '<br>');
    for (const u of [d.enlace, d.validar]) if (u) html = html.replaceAll(esc(u), `<a href="${esc(u)}">${esc(u)}</a>`);
    html = pub?.html ?? `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#0f172a;max-width:560px"><div style="height:5px;background:${esc(d.T.color)};border-radius:3px;margin-bottom:14px"></div>${await cabeceraCorreo()}${html}</div>`;
    const conPdf = pub ? pub.adjunto : await on('im_envio_email_pdf');
    const b = /^[A-Za-z0-9+/=]+$/.test(pdf) && conPdf ? Buffer.from(pdf, 'base64') : null;
    const adj = b && b.length > 100 && b.length < 8_000_000 && b.subarray(0, 5).toString() === '%PDF-' ? [{ filename: `${d.numero || `indicacion-${d.id}`}.pdf`, content: b, contentType: 'application/pdf' }] : [];
    const r = await correo(destino, d.paciente.nombre, pub?.asunto || render(await imCfg('im_envio_email_asunto'), v), html, txt, adj);
    return r.ok ? { ok: true, destino, detalle: adj.length ? 'Enviado con PDF' : 'Enviado', msg: `Correo enviado a ${destino}.` }
      : { ok: false, destino, detalle: r.error ?? 'error', msg: `No se pudo enviar el correo: ${r.error ?? 'error'}` };
  }
  const tel = e164(destino);
  if (!tel) throw err(`Teléfono inválido para ${canal === 'sms' ? 'SMS' : 'WhatsApp'}.`);
  if (canal === 'whatsapp') {
    const txt = pub?.whatsapp || render(await imCfg('im_envio_wa_texto'), v);
    if (waApi && (await whatsapp(null, tel, {}, 'indicacion', txt)).ok) return { ok: true, destino: tel, detalle: 'API', msg: `WhatsApp enviado a ${tel}.` };
    return { ok: true, destino: tel, detalle: 'Abierto en WhatsApp', msg: 'WhatsApp abierto con el mensaje listo: solo pulsa enviar.', abrir: `https://wa.me/${tel.slice(1)}?text=${encodeURIComponent(txt)}` };
  }
  const txt = pub?.sms || render(await imCfg('im_envio_sms_texto'), v);
  if (!(await canales()).sms.listo) return { ok: true, destino: tel, detalle: 'Abierto en el teléfono', msg: 'Twilio no está configurado: se abre la app de mensajes con el texto listo.', abrir: `sms:${tel}?&body=${encodeURIComponent(txt)}` };
  const r = await sms(tel, txt);
  return r.ok ? { ok: true, destino: tel, detalle: 'Twilio', msg: `SMS enviado a ${tel}.` } : { ok: false, destino: tel, detalle: r.error ?? 'error', msg: `No se pudo enviar el SMS: ${r.error ?? 'error'}` };
}

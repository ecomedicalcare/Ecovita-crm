import { exigirCobro, ordenDe } from '../../clinico/barrera';
import type { RespEnvioPacs } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { copiaDe } from '../../migracion/archivos/fuentes';
import { leerArchivo } from '@/lib/archivos';
import { cfgTexto } from '../../acceso/config';
import type { Peticion } from '../../acceso/registro';
import { correo, e164, whatsapp, type Adjunto } from '../../agenda/avisos/canales';
import { baseUrl } from '../../docmed/envio';
import { adjunto } from '../../evaluaciones/envios';
import { err, exigir, log, puede, s, texto, type Entrada, type Quien } from '../comun';
import { MAX_MB, firmados } from './datos';

/**
 * Envío al paciente (pacsEnviarInformePorCanal del CRM, rehecho). Uno o varios estudios firmados DEL MISMO paciente en un
 * solo correo: el PDF de cada informe (lo arma el navegador, igual al que se descarga) y sus collages tal cual se
 * guardaron —calidad nativa—; si todo pasa de MAX_MB, los collages se cambian por el enlace de verificación, donde se
 * descargan. WhatsApp manda el enlace (sin datos clínicos). Cada envío queda como entrega y el estudio pasa a «entregado».
 */
type F = Record<string, unknown>;
const correoOk = (x: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const esc = (t: string) => t.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!);
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

async function entregar(q: Quien, ids: number[], metodo: string, destino: string) {
  await tx(async (c) => {
    for (const id of ids) await ej('INSERT INTO pacs.entregas (estudio_id, metodo, destino, realizado_por, creado_en) VALUES (:e, :m, :d, :u, now())', { e: id, m: metodo, d: destino.slice(0, 180), u: q.uid }, c);
    await ej(`UPDATE pacs.estudios SET estado = 'entregado', fecha_entrega = now(), actualizado_por = :u WHERE id = ANY(:ids::bigint[]) AND estado NOT IN ('entregado', 'cancelado')`, { ids, u: q.uid }, c);
  });
}

export async function enviarPaciente(q: Quien, i: Entrada, p: Peticion, origen: string): Promise<RespEnvioPacs> {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para enviar informes.');
  const ids = [...new Set((Array.isArray(i.estudios) ? i.estudios : []).map(Number).filter((x) => x > 0))].slice(0, 12);
  const canal = ['email', 'whatsapp', 'ambos'].includes(s(i.canal)) ? s(i.canal) : 'email';
  if (!ids.length) throw err('Elige al menos un estudio.');
  const est = await firmados('pe.id = ANY(:ids::bigint[])', { ids });
  if (est.length !== ids.length) throw err('Solo se envían estudios con el informe firmado (alguno no lo está o fue cancelado).', 409, 'sin_firmar');
  if (new Set(est.map((e) => e.pid)).size > 1) throw err('Los estudios de un envío deben ser del mismo paciente.');
  for (const x of ids) await exigirCobro(q, await ordenDe('pacs', x), 'entregar', 'El informe', p); // fin-13d (D1, D10)
  const pac = await uno<F>("SELECT nombre, coalesce(apellido, '') AS ap, coalesce(email, '') AS email, coalesce(telefono, '') AS tel FROM clinico.pacientes WHERE id = :id", { id: est[0]!.pid });
  const tokens = await sel<F>(`SELECT DISTINCT ON (estudio_id) estudio_id::int AS e, coalesce(nullif(qr_token, ''), token_pub) AS t FROM pacs.informes
    WHERE estudio_id = ANY(:ids::bigint[]) AND deleted_at IS NULL AND estado_informe = 'final' ORDER BY estudio_id, id DESC`, { ids });
  const url = (id: number) => `${baseUrl(origen)}/validar/pacs?token=${s(tokens.find((t) => Number(t.e) === id)?.t)}`;
  const nombre = `${s(pac?.nombre)} ${s(pac?.ap)}`.trim(), nums = est.map((e) => e.numero).join(', '), avisos: string[] = [], hechos: string[] = [];
  let abrir: string | null = null;

  if (canal !== 'whatsapp') {
    const para = s(i.email).trim() || s(pac?.email);
    if (!correoOk(para)) throw err(para ? `El correo no es válido: ${para}` : 'El paciente no tiene correo registrado. Escríbelo.');
    const pdfs: Adjunto[] = (Array.isArray(i.adjuntos) ? i.adjuntos : []).slice(0, ids.length).map((a) => adjunto(a, 12));
    if (pdfs.length !== ids.length) throw err('Falta el PDF de algún informe. Vuelve a intentarlo.');
    let total = pdfs.reduce((n, a) => n + a.content.length, 0), sinCol = false;
    const cols: Adjunto[] = [];
    if (i.collages === true) {
      for (const e of est) for (const c of e.collages) {
        const a = await uno<F>('SELECT ruta_relativa, legacy_id, lower(coalesce(extension, \'\')) AS x FROM pacs.archivos WHERE id = :id', { id: c.id });
        if (!a || total + c.bytes > MAX_MB * 1048576) { sinCol = true; continue; }
        const rel = a.legacy_id != null ? await copiaDe('pacs.archivos', 'ruta_relativa', c.id) : s(a.ruta_relativa); // del CRM: su copia (des-1)
        const b = rel ? await leerArchivo(rel).catch(() => null) : null;
        if (!b) { avisos.push(`No se encontró el collage «${c.nombre}».`); continue; }
        total += b.length; cols.push({ filename: `${e.numero}_${c.nombre}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_'), content: b, contentType: MIME[s(a.x)] ?? 'application/octet-stream' });
      }
      if (sinCol) avisos.push(`Los collages pasaban de ${MAX_MB} MB: el paciente los descarga desde el enlace del correo.`);
    }
    const asunto = texto(i.asunto, 200) || `Informe radiológico — ${nums}`, cuerpo = texto(i.cuerpo, 6000) || `Estimado/a ${nombre}, le enviamos su informe radiológico.`;
    const enlaces = est.map((e) => `${e.numero} (${e.tipo}): ${url(e.id)}`);
    const pie = `\n\nVerifique su informe y descargue sus imágenes aquí:\n${enlaces.join('\n')}`;
    const html = `<div style="font:14px/1.6 Arial,sans-serif;color:#1e293b">${esc(cuerpo).replace(/\n/g, '<br>')}<p style="margin-top:16px">Verifique su informe y descargue sus imágenes aquí:</p><ul>${
      est.map((e) => `<li><a href="${esc(url(e.id))}">${esc(e.numero)} · ${esc(e.tipo)}</a></li>`).join('')}</ul></div>`;
    const r = await correo(para, nombre, asunto, html, cuerpo + pie, [...pdfs, ...cols]);
    await log(q, 'pacs_envio_email', `Informe(s) ${nums} → ${para} (${pdfs.length} PDF, ${cols.length} collage): ${r.ok ? 'OK' : `FALLÓ — ${r.error}`}`, p, ids[0]);
    if (!r.ok) throw err(`No se pudo enviar el correo: ${r.error ?? 'error'}`, 422, 'envio');
    await entregar(q, ids, 'email', para); hechos.push(`Correo enviado a ${para}`);
  }
  if (canal !== 'email') {
    const tel = e164(s(i.telefono).trim() || s(pac?.tel));
    if (!tel) { if (canal === 'whatsapp') throw err('El paciente no tiene un teléfono válido. Escríbelo.'); avisos.push('WhatsApp: el paciente no tiene un teléfono válido.'); }
    else {
      const centro = await cfgTexto('clinic_name', 'Ecomedicc');
      const msg = `Hola ${s(pac?.nombre)}, ${ids.length > 1 ? 'sus informes radiológicos ya están listos' : 'su informe radiológico ya está listo'} (${centro}). Puede verlos y descargar sus imágenes aquí:\n${est.map((e) => `${e.numero}: ${url(e.id)}`).join('\n')}`;
      const api = !!(await cfgTexto('whatsapp_api_token')).trim() && !!(await cfgTexto('whatsapp_phone_number_id')).trim();
      const ok = api && (await whatsapp(null, tel, {}, 'pacs', msg)).ok;
      if (!ok) abrir = `https://wa.me/${tel.slice(1)}?text=${encodeURIComponent(msg)}`;
      await log(q, 'pacs_envio_whatsapp', `Informe(s) ${nums} por WhatsApp a ${tel}: ${ok ? 'API' : 'abierto en WhatsApp'}`, p, ids[0]);
      await entregar(q, ids, 'whatsapp', tel); hechos.push(ok ? `WhatsApp enviado a ${tel}` : 'WhatsApp abierto con el mensaje listo: solo pulsa enviar');
    }
  }
  return { ok: true, msg: hechos.join(' · ') || 'Listo', abrir, avisos };
}

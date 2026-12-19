import { exigirCobro, ordenDe } from '../../clinico/barrera';
import { anexoPacs, type RespEnvioPacs, rutaValidar } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { leerArchivo } from '@/lib/archivos';
import { cfgTexto } from '../../acceso/config';
import type { Peticion } from '../../acceso/registro';
import { correo, e164, whatsapp, type Adjunto } from '../../agenda/avisos/canales';
import { baseUrl } from '../../docmed/envio';
import { cabeceraCorreo } from '../../marco/identidad';
import { adjunto } from '../../evaluaciones/envios';
import { err, exigir, log, puede, s, texto, type Entrada, type Quien } from '../comun';
import { MAX_MB, clavePacs, firmados, varsPacs } from './datos';
import { pdfDeCadaEstudio } from './huella';
import { correoModal, textoModal } from '../../correos-motor/modal';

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
  const url = (id: number) => `${baseUrl(origen)}${rutaValidar('pacs', s(tokens.find((t) => Number(t.e) === id)?.t))}`;
  const nombre = `${s(pac?.nombre)} ${s(pac?.ap)}`.trim(), nums = est.map((e) => e.numero).join(', '), avisos: string[] = [], hechos: string[] = [];
  let abrir: string | null = null;
  const vars = varsPacs({ nombre: s(pac?.nombre), apellido: s(pac?.ap) }, est, await cfgTexto('clinic_name', 'Ecognia')), clave = clavePacs(est.length);

  if (canal !== 'whatsapp') {
    const para = s(i.email).trim() || s(pac?.email);
    if (!correoOk(para)) throw err(para ? `El correo no es válido: ${para}` : 'El paciente no tiene correo registrado. Escríbelo.');
    const pdfs: Adjunto[] = (Array.isArray(i.adjuntos) ? i.adjuntos : []).slice(0, ids.length).map((a) => adjunto(a, 12));
    if (pdfs.length !== ids.length) throw err('Falta el PDF de algún informe. Vuelve a intentarlo.');
    const huellas = pdfDeCadaEstudio(pdfs, ids.map((id) => s(tokens.find((t) => Number(t.e) === id)?.t)));
    if (!huellas) {
      for (const e of ids) await log(q, 'pacs_envio_rechazado', `Envío de ${nums} rechazado: algún PDF no era el del informe firmado vigente`, p, e); // PAC-14
      throw err('El PDF de algún informe no corresponde al informe firmado vigente. Cierra el envío y vuelve a abrirlo.', 409, 'pdf_ajeno');
    }
    let total = pdfs.reduce((n, a) => n + a.content.length, 0), sinCol = false;
    const cols: Adjunto[] = [], colIds: number[] = [];
    if (i.collages === true) {
      for (const e of est) for (const c of e.collages) {
        const a = await uno<F>('SELECT ruta_relativa, lower(coalesce(extension, \'\')) AS x FROM pacs.archivos WHERE id = :id', { id: c.id });
        if (!a || total + c.bytes > MAX_MB * 1048576) { sinCol = true; continue; }
        const rel = s(a.ruta_relativa);
        const b = rel ? await leerArchivo(rel).catch(() => null) : null;
        if (!b) { avisos.push(`No se encontró el collage «${c.nombre}».`); continue; }
        total += b.length; colIds.push(c.id); cols.push({ filename: `${e.numero}_${c.nombre}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_'), content: b, contentType: MIME[s(a.x)] ?? 'application/octet-stream' });
      }
      if (sinCol) avisos.push(`Los collages pasaban de ${MAX_MB} MB: el paciente los descarga desde el enlace del correo.`);
    }
    // C4: los enlaces van siempre, fijos debajo del mensaje (sin ellos el paciente no descarga sus imágenes)
    const anexo = anexoPacs(est.map((e) => ({ numero: e.numero, tipo: e.tipo, url: url(e.id) })));
    const pub = await correoModal(clave, vars, { asunto: texto(i.asunto, 200), cuerpo: texto(i.cuerpo, 6000) }, anexo); // doc-5c (C2)
    const asunto = pub?.asunto || texto(i.asunto, 200) || `Informe radiológico — ${nums}`, cuerpo = texto(i.cuerpo, 6000) || `Estimado/a ${nombre}, le enviamos su informe radiológico.`;
    const html = pub?.html ?? `<div style="font:14px/1.6 Arial,sans-serif;color:#1e293b">${await cabeceraCorreo()}${esc(cuerpo).replace(/\n/g, '<br>')}${anexo.html}</div>`;
    const r = await correo(para, nombre, asunto, html, pub?.texto ?? `${cuerpo}\n\n${anexo.texto}`, [...pdfs, ...cols]);
    await log(q, 'pacs_envio_email', `Informe(s) ${nums} → ${para} (${pdfs.length} PDF ${huellas.join(', ')}; ${cols.length} collage${cols.length ? ` #${colIds.join(', #')}` : ''}): ${r.ok ? 'OK' : `FALLÓ — ${r.error}`}`, p, ids[0]);
    // PAC-14: cada estudio del envío deja su línea (antes solo el primero)
    for (const e of ids.slice(1)) await log(q, 'pacs_envio_email', `Informe(s) ${nums} → ${para} (mismo correo; detalle en el estudio #${ids[0]}): ${r.ok ? 'OK' : 'FALLÓ'}`, p, e);
    if (!r.ok) throw err(`No se pudo enviar el correo: ${r.error ?? 'error'}`, 422, 'envio');
    await entregar(q, ids, 'email', para); hechos.push(`Correo enviado a ${para}`);
  }
  if (canal !== 'email') {
    const tel = e164(s(i.telefono).trim() || s(pac?.tel));
    if (!tel) { if (canal === 'whatsapp') throw err('El paciente no tiene un teléfono válido. Escríbelo.'); avisos.push('WhatsApp: el paciente no tiene un teléfono válido.'); }
    else {
      const centro = await cfgTexto('clinic_name', 'Ecognia'), links = est.map((e) => `${e.numero}: ${url(e.id)}`).join('\n');
      const propio = (await textoModal(clave, vars))?.whatsapp.trim(); // doc-5c (C5): texto de la plantilla y el enlace al final
      const msg = propio ? `${propio}\n${links}` : `Hola ${s(pac?.nombre)}, ${ids.length > 1 ? 'sus informes radiológicos ya están listos' : 'su informe radiológico ya está listo'} (${centro}). Puede verlos y descargar sus imágenes aquí:\n${links}`;
      const api = !!(await cfgTexto('whatsapp_api_token')).trim() && !!(await cfgTexto('whatsapp_phone_number_id')).trim();
      const ok = api && (await whatsapp(null, tel, {}, 'pacs', msg)).ok;
      if (!ok) abrir = `https://wa.me/${tel.slice(1)}?text=${encodeURIComponent(msg)}`;
      await log(q, 'pacs_envio_whatsapp', `Informe(s) ${nums} por WhatsApp a ${tel}: ${ok ? 'API' : 'abierto en WhatsApp'}`, p, ids[0]);
      await entregar(q, ids, 'whatsapp', tel); hechos.push(ok ? `WhatsApp enviado a ${tel}` : 'WhatsApp abierto con el mensaje listo: solo pulsa enviar');
    }
  }
  return { ok: true, msg: hechos.join(' · ') || 'Listo', abrir, avisos };
}

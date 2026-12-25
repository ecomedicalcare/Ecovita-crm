import { exigirEntregaPublica } from '../../clinico/barrera';
import { adendasDe } from './adenda';
import { exigirMapaPublico } from '../mapa/cobro';
import type { PdfCtxPacs, ValidarPacs } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { permitir } from '@/lib/limites';
import { exigirPase, mascaraDoc, mascaraNombre } from '@/lib/validacion';
import { leerArchivo, responderArchivo } from '@/lib/archivos';
import { cfgBool } from '../../acceso/config';
import { centroVal } from '../../certificados/validar';
import { err, s, vigenciaMeses } from '../comun';
import { centroPacs, medicoPacs, pdfCtxPacs } from './pdf';
import { archivosFirmados } from '../estudio/candado';

/**
 * Verificación pública del QR, sin sesión (qr-1): estado y vigencia del informe, estudio, paciente enmascarado y médico
 * (firma y sello solo con pacs_verificar_firma_sello). El PDF y las imágenes solo con el pase del paciente (fecha de
 * nacimiento) y con el informe firmado y vigente —y las imágenes, si no vencieron—, siempre por esta API (nunca una
 * ruta de archivo). El límite y la bitácora de la consulta los pone la ruta; las imágenes tienen su propio límite.
 */
type F = Record<string, unknown>;
const TOKEN = /^[a-f0-9]{16,64}$/;
const dmy = (f: unknown) => (f ? s(f).slice(0, 10).split('-').reverse().join('/') : null);

async function buscar(token: string, ip: string, imagen = false) {
  if (imagen && !(await permitir(`pacsimg:${ip}`, 400, 600))) throw err('Demasiados intentos de verificación desde su conexión. Espere unos minutos e inténtelo de nuevo.', 429, 'limite');
  if (!TOKEN.test(token)) throw err('El código de verificación no es válido. Escanea de nuevo el QR del informe.', 400, 'token');
  const meses = await vigenciaMeses();
  // pacs-m1 (PAC-3): el QR de una versión anterior (corregida) sigue respondiendo, pero como «reemplazado»
  let viejo: number | null = null, filtro = '(pi.qr_token = :t OR pi.token_pub = :t)', inf = 0;
  if (!(await uno('SELECT 1 FROM pacs.informes WHERE qr_token = :t OR token_pub = :t LIMIT 1', { t: token }))) {
    const v = await uno<{ inf: number; ver: number }>('SELECT informe_id::int AS inf, version::int AS ver FROM pacs.informes_versiones WHERE qr_token = :t AND deleted_at IS NULL LIMIT 1', { t: token });
    if (v) { viejo = v.ver; inf = v.inf; filtro = 'pi.id = :inf'; }
  }
  const r = await uno<F>(`SELECT pi.id::int AS iid, pi.estudio_id::int AS eid, pi.estado_informe AS est, coalesce(pi.version, 1)::int AS ver, pi.medico_firmante_id::int AS mid,
      to_char(pi.firmado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS firm, to_char((pi.firmado_en + make_interval(months => :m)) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS vence,
      floor(extract(epoch FROM (pi.firmado_en + make_interval(months => :m) - now())) / 86400)::int AS dias,
      round(100 * greatest(0, least(1, extract(epoch FROM (pi.firmado_en + make_interval(months => :m) - now())) / nullif(extract(epoch FROM make_interval(months => :m)), 0))))::int AS pct,
      pe.numero_estudio AS num, pe.modalidad AS mo, coalesce(pe.tipo_estudio, '') AS tipo, coalesce(pe.region_anatomica, '') AS reg,
      to_char(pe.fecha_solicitud AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS sol, to_char(pe.fecha_informe AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS inf,
      pe.imagenes_expires_at AS exp, (pe.imagenes_expires_at IS NOT NULL AND pe.imagenes_expires_at < now()) AS vencidas,
      p.nombre AS pn, coalesce(p.apellido, '') AS pa, coalesce(p.cedula, '') AS pc, coalesce(p.pasaporte, '') AS pp,
      (pi.deleted_at IS NOT NULL OR pe.deleted_at IS NOT NULL) AS anulado,
      pe.orden_id::int AS orden, EXISTS (SELECT 1 FROM pacs.entregas en WHERE en.estudio_id = pe.id) AS entregado
    FROM pacs.informes pi JOIN pacs.estudios pe ON pe.id = pi.estudio_id JOIN clinico.pacientes p ON p.id = pe.paciente_id
    WHERE ${filtro} ORDER BY pi.deleted_at NULLS FIRST, pi.id DESC LIMIT 1`, { t: token, m: meses, inf });
  if (!r) throw err('No encontramos ningún informe con este código de verificación.', 404, 'no_encontrado');
  const reemplazado = viejo != null && viejo < Number(r.ver);
  const anulado = !!r.anulado, firmado = !anulado && !reemplazado && r.est === 'final', vigente = firmado && Number(r.dias) >= 0;
  return { r, anulado, firmado, vigente, imagenes: vigente && !r.vencidas, reemplazado, viejo };
}

export async function validarPacs(token: string, ip: string, pase: string | null): Promise<ValidarPacs> {
  const { r, anulado, firmado, vigente, imagenes, reemplazado, viejo } = await buscar(token, ip);
  const conPase = !!pase && imagenes && (() => { try { exigirPase('pacs', token, pase); return true; } catch { return false; } })();
  const conFirma = vigente && (await cfgBool('pacs_verificar_firma_sello', false));
  const m = await medicoPacs(Number(r.mid) || 0), c = await centroPacs(), cv = await centroVal();
  const archivos = imagenes ? await sel<F>(`SELECT id::int, coalesce(nombre_original, nombre_archivo, 'imagen') AS n,
      (coalesce(nombre_archivo, '') LIKE 'collage_%' OR coalesce(anotacion, '') LIKE '%"tipo":"collage"%') AS col
    FROM pacs.archivos WHERE estudio_id = :e AND deleted_at IS NULL AND legacy_id IS NULL AND lower(coalesce(extension, '')) IN ('png','jpg','jpeg','gif','webp')
      AND (:fir::bigint[] IS NULL OR id = ANY(:fir)) ORDER BY orden, id`, { e: r.eid, fir: await archivosFirmados(Number(r.eid)) }) : [];
  return {
    estado: anulado ? 'anulado' : reemplazado ? 'reemplazado' : !firmado ? (r.est === 'corregido' ? 'en_correccion' : 'sin_firmar') : vigente ? 'vigente' : 'vencido',
    version_actual: reemplazado && r.est === 'final' ? Number(r.ver) : null,
    numero: s(r.num), modalidad: s(r.mo), tipo: s(r.tipo), region: s(r.reg), solicitado: dmy(r.sol) ?? '', informado: dmy(r.inf),
    firmado: firmado ? dmy(r.firm) : null, vence: firmado ? dmy(r.vence) : null, dias_restantes: vigente ? Number(r.dias) : null, pct_vigencia: vigente ? Number(r.pct) || 0 : 0, version: viejo ?? (Number(r.ver) || 1),
    paciente: { nombre: mascaraNombre(`${s(r.pn)} ${s(r.pa)}`), doc_label: s(r.pc) ? 'Cédula' : s(r.pp) ? 'Pasaporte' : 'Documento', doc: mascaraDoc(s(r.pc) || s(r.pp)) },
    medico: { nombre: m ? `${m.titulo} ${m.nombre}` : '—', especialidad: m?.especialidad || '—', exequatur: m?.exequatur || '—', cmd: m?.cmd || '',
      firma: conFirma ? m?.firma ?? null : null, sello: conFirma ? m?.sello ?? null : null },
    imagenes: conPase ? archivos.map((a) => ({ id: Number(a.id), nombre: s(a.n), collage: !!a.col })) : [], n_imagenes: archivos.length,
    imagenes_expiran: r.exp ? dmy(new Date(r.exp as string).toISOString()) : null, imagenes_vencidas: !!r.vencidas,
    // pacs-m2 · F5: que existe cada adenda, cuándo y quién la firmó (sin su texto: la página pública no lleva datos clínicos)
    adendas: firmado ? (await adendasDe(Number(r.iid), Number(r.ver) || 1)).map((a) => ({ firmado: dmy(a.firmado) ?? '', medico: a.medico })) : [],
    centro: { nombre: c.nombre, slogan: c.slogan, logo: cv.logo, rnc: c.rnc, telefono: c.telefono, whatsapp: c.whatsapp, email: c.email, web: c.web, direccion: c.direccion },
  };
}

/** Lo que el paciente necesita para su PDF: solo informe firmado y vigente. */
export async function docPublico(token: string, ip: string, pase: string | null): Promise<PdfCtxPacs> {
  exigirPase('pacs', token, pase);
  const { r, firmado, vigente, reemplazado, viejo } = await buscar(token, ip);
  if (reemplazado) throw err(`Este QR es de la versión ${viejo} del informe, que fue corregida. Pide al centro el informe vigente.`, 410, 'reemplazado');
  if (!firmado) throw err('El informe todavía no está firmado.', 403, 'sin_firmar');
  if (!vigente) throw err(`Este informe superó su vigencia de ${await vigenciaMeses()} meses. Solicita un informe actualizado al centro.`, 410, 'vencido');
  await exigirEntregaPublica(Number(r.orden) || null, !!r.entregado); // fin-13d (H16)
  await exigirMapaPublico(Number(r.eid), !!r.entregado); // map-2b
  if (!r.entregado) await marcarEntregado(Number(r.eid));
  return pdfCtxPacs(r.eid, 0);
}

/**
 * qr-2b (V4): la primera vez que el paciente baja su informe (portal o validación), el estudio queda «Entregado» con su
 * registro en las entregas, igual que un envío del personal (sin usuario: lo bajó el paciente).
 */
async function marcarEntregado(eid: number) {
  await tx(async (c) => {
    const n = await ej(`INSERT INTO pacs.entregas (estudio_id, metodo, destino, creado_en)
      SELECT :e, 'portal', 'Descarga del paciente', now() WHERE NOT EXISTS (SELECT 1 FROM pacs.entregas WHERE estudio_id = :e AND deleted_at IS NULL)`, { e: eid }, c);
    if (n) await ej(`UPDATE pacs.estudios SET estado = 'entregado', fecha_entrega = now() WHERE id = :e AND estado NOT IN ('entregado', 'cancelado')`, { e: eid }, c);
  });
}

/** Una imagen del estudio por el QR: informe firmado y vigente, imágenes sin vencer y archivo de ese estudio. */
export async function imagenPublica(token: string, img: number, descargar: boolean, ip: string, pase: string | null): Promise<Response> {
  exigirPase('pacs', token, pase);
  const { r, imagenes } = await buscar(token, ip, true);
  if (!imagenes) throw err('Las imágenes de este estudio ya no están disponibles.', 410, 'no_disponible');
  await exigirEntregaPublica(Number(r.orden) || null, !!r.entregado); // fin-13d (H16)
  await exigirMapaPublico(Number(r.eid), !!r.entregado); // map-2b
  const a = await uno<F>(`SELECT ruta_relativa, lower(coalesce(extension, '')) AS ext, coalesce(nombre_original, nombre_archivo, 'imagen') AS n
    FROM pacs.archivos WHERE id = :id AND estudio_id = :e AND deleted_at IS NULL AND legacy_id IS NULL
      AND (:fir::bigint[] IS NULL OR id = ANY(:fir))`, { id: img, e: r.eid, fir: await archivosFirmados(Number(r.eid)) });
  if (!a) throw err('Imagen no encontrada.', 404, 'no_encontrado');
  const ext = s(a.ext) === 'jpeg' ? 'jpg' : s(a.ext);
  if (!['png', 'jpg', 'gif', 'webp'].includes(ext)) throw err('Imagen no encontrada.', 404, 'no_encontrado');
  return responderArchivo(await leerArchivo(s(a.ruta_relativa)), ext, s(a.n), descargar);
}

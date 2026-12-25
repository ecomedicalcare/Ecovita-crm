import { CLAVES_CORREO_CERT, CORREO_CERT_DEFECTO, correoCertHtml, limpiarPlantillaCorreo, rellenar, type PlantillaCorreoCert, type VarsCorreoCert, rutaValidar } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';
import { guardarArchivo, leerArchivo, responderArchivo, TIPOS } from '@/lib/archivos';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { correo } from '../agenda/avisos/canales';
import { baseUrl } from '../docmed/envio';
import { correoPublicado } from '../correos-motor/enviar';
import { err, exigir, log, puede, type Quien } from './comun';
import { TIPO } from './detalle';
import { exigirEntregaCert } from './emision';

/**
 * Apostilla del certificado (pedido de Carlos, 19-nov-2026): subir el documento que vuelve apostillado del MIREX (carpeta
 * PRIVADA, solo con sesión y permiso), verlo, quitarlo y enviarlo por correo al paciente con su plantilla. También lee y
 * guarda las plantillas de correo de Certificados (Plantillas › Certificados). Todo queda en la bitácora.
 */
type Fila = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v));
const fechaRd = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso);

async function cert(id: number) {
  const c = await uno<Fila>(`SELECT c.id::int, c.numero_certificado AS n, c.tipo_certificado AS t, c.estado, c.qr_token AS tok, c.fecha_emision::date::text AS fe, c.destino_pais AS dest,
      c.apostilla_ruta AS ruta, c.apostilla_ext AS ext, c.apostilla_nombre AS nom, p.nombre AS pn, coalesce(p.apellido, '') AS pa, p.email
    FROM documentos.certificados c JOIN clinico.pacientes p ON p.id = c.paciente_id WHERE c.id = :id AND c.deleted_at IS NULL`, { id });
  if (!c) throw err('Certificado no encontrado.', 404, 'no_encontrado');
  return c;
}

export async function plantillaCorreo(): Promise<PlantillaCorreoCert> {
  const v: Partial<Record<keyof PlantillaCorreoCert, string>> = {};
  for (const [k, clave] of Object.entries(CLAVES_CORREO_CERT)) v[k as keyof PlantillaCorreoCert] = await cfgTexto(clave, CORREO_CERT_DEFECTO[k as keyof PlantillaCorreoCert]);
  return limpiarPlantillaCorreo(v);
}

export async function guardarPlantillaCorreo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'), 'Necesitas el permiso de editar certificados.');
  const v = limpiarPlantillaCorreo(i as Partial<Record<keyof PlantillaCorreoCert, unknown>>);
  for (const [k, clave] of Object.entries(CLAVES_CORREO_CERT))
    await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES (:c, :v, 'string', 'certificados', now(), :u)
      ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { c: clave, v: v[k as keyof PlantillaCorreoCert], u: q.uid });
  recargarConfig();
  await log(q, 'plantilla_correo_certificado', 'Plantillas de correo de certificados actualizadas', p);
  return { ok: true, msg: 'Plantillas de correo guardadas.', plantilla: v };
}

/** Variables del correo de un certificado. */
export async function variables(c: Fila, origen: string): Promise<VarsCorreoCert> {
  return { paciente: `${s(c.pn)} ${s(c.pa)}`.trim(), numero: s(c.n), tipo: TIPO[s(c.t)] ?? s(c.t), fecha: fechaRd(s(c.fe)), destino: s(c.dest),
    centro: (await cfgTexto('clinic_name', 'Ecognia')) || 'Ecognia', enlace: c.tok ? `${baseUrl(origen)}${rutaValidar('certificado', s(c.tok))}` : '' };
}

export async function subir(q: Quien, id: number, archivo: File, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'), 'No tienes permiso para adjuntar la apostilla.');
  const c = await cert(id);
  if (c.estado === 'anulado') throw err('El certificado está anulado.', 409, 'anulado');
  if (c.estado === 'borrador') throw err('Emite el certificado antes de subir su apostilla.', 409, 'borrador');
  const g = await guardarArchivo(`certificados/${id}`, Buffer.from(await archivo.arrayBuffer()));
  const nombre = (archivo.name || `Apostilla_${s(c.n)}.${g.ext}`).replace(/[\\/<>:"|?*\u0000-\u001f]/g, '_').slice(0, 160);
  await ej(`UPDATE documentos.certificados SET apostillar = true, apostilla_ruta = :r, apostilla_ext = :x, apostilla_nombre = :n, apostilla_subida_en = now(),
      apostilla_subida_por = :u, apostilla_enviada_en = NULL, actualizado_en = now() WHERE id = :id`, { id, r: g.ruta, x: g.ext, n: nombre, u: q.uid });
  await log(q, 'subir_apostilla_certificado', `Documento apostillado «${nombre}» adjuntado al certificado ${s(c.n)}`, p, id);
  return { ok: true, msg: 'Documento apostillado guardado.' };
}

export async function ver(q: Quien, id: number, descargar: boolean, p: Peticion): Promise<Response> {
  const c = await cert(id);
  if (!c.ruta) throw err('Este certificado aún no tiene el documento apostillado.', 404, 'sin_apostilla');
  const b = await leerArchivo(s(c.ruta));
  await log(q, descargar ? 'descargar_apostilla_certificado' : 'ver_apostilla_certificado', `Apostilla del certificado ${s(c.n)}`, p, id);
  return responderArchivo(b, s(c.ext), s(c.nom) || `Apostilla_${s(c.n)}.${s(c.ext)}`, descargar);
}

export async function quitar(q: Quien, id: number, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'), 'No tienes permiso para quitar la apostilla.');
  const c = await cert(id);
  if (!c.ruta) throw err('No hay documento apostillado que quitar.');
  // El archivo se conserva en la carpeta privada (rastro); el certificado vuelve a «esperando el MIREX»
  await ej(`UPDATE documentos.certificados SET apostilla_ruta = NULL, apostilla_ext = NULL, apostilla_nombre = NULL, apostilla_subida_en = NULL, apostilla_enviada_en = NULL,
      actualizado_en = now() WHERE id = :id`, { id });
  await log(q, 'quitar_apostilla_certificado', `Documento apostillado quitado del certificado ${s(c.n)} (ruta conservada: ${s(c.ruta)})`, p, id);
  return { ok: true, msg: 'Documento apostillado quitado.' };
}

export async function enviar(q: Quien, i: Record<string, unknown>, p: Peticion, origen: string) {
  exigir(puede(q, 'puede_ver_certificados'));
  const id = Number(i.cert_id) || 0, c = await cert(id);
  if (c.estado === 'anulado') throw err('El certificado está anulado: no se puede enviar.');
  await exigirEntregaCert(q, id, p); // fin-13d: la apostilla es una entrega
  if (!c.ruta) throw err('Primero sube el documento apostillado.');
  const destino = String(i.destino ?? '').trim() || s(c.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) throw err(destino ? `El correo no es válido: ${destino}` : 'El paciente no tiene correo registrado. Indícalo manualmente.');
  const pl = await plantillaCorreo(), v = await variables(c, origen);
  const b = await leerArchivo(s(c.ruta)), ext = s(c.ext);
  // doc-5a: el apostillado siempre va adjunto (es lo que se envía); el texto sale del correo publicado si lo hay
  const adj = [{ filename: `Apostilla_${v.numero}.${ext}`, content: b, contentType: TIPOS[ext] ?? 'application/octet-stream' }];
  const pub = await correoPublicado('apostilla', { ...v, nombre: s(c.pn).trim().split(/\s+/)[0] ?? '' });
  const r = pub ? await correo(destino, v.paciente, pub.asunto, pub.html, pub.texto, adj)
    : await correo(destino, v.paciente, rellenar(pl.ap_asunto, v), correoCertHtml(pl.ap_cuerpo, v, true), `${rellenar(pl.ap_cuerpo, v)}\n\n${v.enlace}`, adj);
  await ej(`INSERT INTO documentos.certificado_envios (certificado_id, canal, destino, ok, detalle, enviado_por, creado_en) VALUES (:id, 'correo', :d, :ok, :x, :u, now())`,
    { id, d: destino.slice(0, 180), ok: r.ok, x: (r.ok ? 'Apostilla enviada' : `Apostilla: ${r.error ?? 'error'}`).slice(0, 255), u: q.uid });
  if (r.ok) await ej(`UPDATE documentos.certificados SET apostilla_enviada_en = now() WHERE id = :id`, { id });
  await log(q, 'enviar_apostilla_certificado', `Apostilla del certificado ${v.numero} a ${destino}: ${r.ok ? 'OK' : `FALLÓ — ${r.error ?? 'error'}`}`, p, id);
  if (!r.ok) throw err(`No se pudo enviar: ${r.error ?? 'error'}`, 422, 'envio');
  return { ok: true, msg: `Apostilla enviada a ${destino}` };
}

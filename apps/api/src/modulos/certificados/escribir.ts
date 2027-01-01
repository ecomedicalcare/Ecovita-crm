import { randomBytes } from 'node:crypto';
import { ej, sel, tx, uno } from '@/lib/pg';
import { cfgBool, cfgNum } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { cifraCert, esDeConsulta, limpiarDestino, motivoCert } from '@ecovita/shared';
import { TIPOS, err, exigir, fecha, idioma, log, puede, type Quien } from './comun';
import { idiomaExiste } from './idiomas';
import { codigoCorto, siguienteNumero } from './numero';
import { fin13Activo } from '../clinico/ordenes';
import { ordenCert } from './emision';
import { ligarConsulta, ligarEmitido } from '../consultorio/ligar';
import { camposDeConsulta, sinPendientes } from './deConsulta';
import { exigirFirma } from '../medicos/autorizados';

/** Certificados cuya aptitud sale de la evaluación médica vinculada (fcu-3 · N3). */
const APTITUD_DE_EVAL: string[] = ['aptitud_fisica', 'buena_salud'];

/** Escrituras: crear, editar, anular, papelera, restaurar y cambiar idioma. Todo en la bitácora. */
type I = Record<string, unknown>;
const txt = (v: unknown, max = 5000) => String(v ?? '').replace(/<[^>]*>/g, '').trim().slice(0, max);
const ent = (v: unknown, min: number, max: number) => { const n = cifraCert(v); return v === '' || v == null || !Number.isFinite(n) ? null : Math.min(max, Math.max(min, Math.round(n))); };
const dec = (v: unknown, max: number) => { const n = cifraCert(v); return v === '' || v == null || !Number.isFinite(n) || n <= 0 ? null : Math.min(max, Math.round(n * 100) / 100); };

/** Campos comunes del formulario (signos vitales y fechas validados). */
async function comunes(i: I) {
  if (!(await idiomaExiste(idioma(i.idioma_certificado)))) throw err('Ese idioma ya no está disponible. Elige otro.');
  return {
    diagnostico: txt(i.diagnostico, 1000), observaciones: txt(i.observaciones, 2000), apto: !(i.apto === 0 || i.apto === '0' || i.apto === false),
    medico_ref_id: Number(i.medico_ref_id) || null, texto: String(i.texto_personalizado ?? '').trim().slice(0, 20000), idioma: idioma(i.idioma_certificado),
    reposo: ent(i.reposo_dias, 1, 365), fi: fecha(i.fecha_inicio) || null, ff: fecha(i.fecha_fin) || null,
    dias: Math.max(1, Number(i.dias_vigencia) || (await cfgNum('cert_vigencia_default_dias', 90, 1, 3650))),
    ta_s: ent(i.sv_ta_sistolica, 0, 999), ta_d: ent(i.sv_ta_diastolica, 0, 999), fc: ent(i.sv_fc, 0, 999), resp: ent(i.sv_resp, 0, 999),
    peso: dec(i.sv_peso, 999.9), talla: dec(i.sv_talla, 999.9), unidad: i.sv_peso_unidad === 'kg' ? 'kg' : 'lbs', incluir: !(i.sv_incluir_en_pdf === '0' || i.sv_incluir_en_pdf === false),
    destino: limpiarDestino(i.destino_pais) || null, apostillar: i.apostillar === true || i.apostillar === '1',
  };
}

/** Las reglas de la ventana, también aquí. La licencia y la constancia tienen las suyas (`camposDeConsulta`). */
function revisar(tipo: string, i: I, c: { medico_ref_id: number | null; texto: string; apto: boolean }) {
  const m = motivoCert({ tipo, medico: c.medico_ref_id, apto: c.apto, texto: c.texto, reposo: i.reposo_dias, signos: i });
  if (m) throw err(m);
}

export async function crear(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_crear_certificados'));
  const pac = Number(i.paciente_id) || 0, tipo = String(i.tipo_certificado ?? '');
  if (!pac) throw err('Debes seleccionar un paciente.');
  if (!TIPOS.includes(tipo as (typeof TIPOS)[number])) throw err('Tipo de certificado inválido.');
  if (!(await uno(`SELECT 1 FROM clinico.pacientes WHERE id = :p AND activo AND deleted_at IS NULL`, { p: pac }))) throw err('Paciente no encontrado o inactivo.');
  // con-4: desde la consulta firma siempre su médico; la licencia y la constancia no existen fuera de ella
  const cons = await ligarConsulta(q, i.consulta_id, pac), dc = camposDeConsulta(tipo, i);
  if (dc && !cons) throw err('La licencia médica y la constancia de asistencia se emiten desde la consulta, en Consultorio.', 409, 'sin_consulta');
  // La licencia y la constancia dan fe de algo que ya pasó: no vencen
  const c = { ...(await comunes(i)), ...(cons && { medico_ref_id: cons.medico }), ...(dc && { reposo: dc.reposo, fi: dc.fi, ff: dc.ff, dias: null }) };
  revisar(tipo, i, c);
  // Evaluación vinculada: la enviada (si es del paciente) o la última finalizada
  let ev = Number(i.evaluacion_id) || 0;
  if (ev && !(await uno(`SELECT 1 FROM clinico.evaluaciones WHERE id = :e AND paciente_id = :p AND deleted_at IS NULL`, { e: ev, p: pac }))) ev = 0;
  if (dc) ev = 0;
  else if (!ev) ev = Number((await uno<{ id: number }>(`SELECT id::int FROM clinico.evaluaciones WHERE paciente_id = :p AND estado = 'finalizado' AND deleted_at IS NULL ORDER BY creado_en DESC LIMIT 1`, { p: pac }))?.id) || 0;
  if (!dc && (await cfgBool('cert_requiere_evaluacion', false)) && !ev) throw err('Este paciente requiere una evaluación médica finalizada antes de poder emitir un certificado.');
  const emp = Number(i.empresa_id) || null;
  if (emp && !(await uno(`SELECT 1 FROM ocupacional.empresas WHERE id = :e AND activo AND deleted_at IS NULL`, { e: emp }))) throw err('Empresa/convenio no encontrado o inactivo.');
  const cof = Number(i.medico_cofirmante_id) || null;
  if (cof) {
    if (!(await uno(`SELECT 1 FROM clinico.medicos WHERE id = :m AND activo AND deleted_at IS NULL`, { m: cof }))) throw err('Médico co-firmante no encontrado o inactivo.');
    if (cof === c.medico_ref_id) throw err('El co-firmante no puede ser el mismo médico que ya firma el certificado.');
  }
  const just = txt(i.justificacion_no_apto, 1000);
  const aptEval = ev ? (await uno<{ a: string | null }>(`SELECT aptitud AS a FROM clinico.evaluaciones WHERE id = :e`, { e: ev }))?.a ?? null : null;
  // fcu-3 · N3: la aptitud física y la buena salud toman la aptitud de la evaluación vinculada (no se teclea de nuevo)
  if (APTITUD_DE_EVAL.includes(tipo) && aptEval) c.apto = aptEval !== 'no_apto';
  if (['viaje', 'buena_salud', 'aptitud_fisica'].includes(tipo) && !just && aptEval === 'no_apto')
    throw err('La evaluación médica vinculada marca al paciente como NO APTO. Para emitir este certificado de todas formas, debes indicar una justificación explícita.', 409, 'no_apto');
  let renov = Number(i.renovado_de_id) || null;
  if (renov && !(await uno(`SELECT 1 FROM documentos.certificados WHERE id = :r AND estado <> 'anulado' AND deleted_at IS NULL`, { r: renov }))) renov = null;
  // fin-13d (D6): con fin-13 nace en borrador, ligado a su orden; el número, el código y el QR llegan al «Emitir»
  // con-4: la licencia y la constancia van incluidas en la consulta, así que se emiten de una vez y sin orden
  const borrador = !dc && (await fin13Activo());
  if (!borrador) { await exigirFirma(q, c.medico_ref_id); await exigirFirma(q, cof); } // 1-ene-2027: el borrador lo prepara cualquiera; emitirlo, no
  // doc-2 (F3): con «Usar el diseño nuevo» encendido, el certificado guarda la versión publicada del diseño de su idioma
  const nuevo = await cfgBool('cert_diseno_nuevo', false);
  const r = await tx(async (cx) => {
    await cx.query(`SELECT pg_advisory_xact_lock(hashtext('cert_numero'))`);
    const orden = borrador ? await ordenCert(pac, Number(i.orden_id) || 0, cx) : null;
    if (borrador && !orden) throw err('Factura primero: este paciente no tiene un certificado facturado pendiente. Factúralo en Caja o en la Agenda (o atiéndelo sin factura) y vuelve a crearlo.', 409, 'factura_primero');
    const numero = borrador ? null : await siguienteNumero(cx), codigo = borrador ? null : await codigoCorto(cx);
    const fila = await uno<{ id: number }>(`INSERT INTO documentos.certificados (numero_certificado, paciente_id, empresa_id, evaluacion_id, renovado_de_id, medico_usuario_id, medico_ref_id,
        medico_cofirmante_id, tipo_certificado, idioma_certificado, diagnostico, reposo_dias, fecha_inicio, fecha_fin, observaciones, apto, qr_token, codigo_corto, texto_personalizado,
        justificacion_no_apto, dias_vigencia, fecha_vencimiento, sv_ta_sistolica, sv_ta_diastolica, sv_fc, sv_resp, sv_peso, sv_peso_unidad, sv_talla, sv_incluir_en_pdf,
        destino_pais, apostillar, orden_id, consulta_id, dirigido_a, hora_llegada, hora_salida, plantilla_id, fecha_emision, estado, creado_en, actualizado_en)
      VALUES (:numero, :pac, :emp, :ev, :renov, :uid, :med, :cof, :tipo, :idioma, :dx, :reposo, :fi, :ff, :obs, :apto, :tok, :codigo, :texto, :just, :dias,
        CASE WHEN :bor THEN NULL ELSE current_date + :dias::int END, :ta_s, :ta_d, :fc, :resp, :peso, :unidad, :talla, :incluir, :destino, :apostillar, :orden, :cons, :dirigido, :llegada, :salida,
        (SELECT pl.id FROM documentos.plantillas pl WHERE :nuevo AND pl.tipo = 'certificado' AND pl.idioma = :idioma AND pl.estado = 'publicada' AND pl.deleted_at IS NULL LIMIT 1),
        CASE WHEN :bor THEN NULL ELSE now() END, CASE WHEN :bor THEN 'borrador' ELSE 'activo' END, now(), now()) RETURNING id::int`, {
      numero, pac, emp, ev: ev || null, renov, uid: q.uid, med: c.medico_ref_id, cof, tipo, idioma: c.idioma, dx: c.diagnostico, reposo: c.reposo, fi: c.fi, ff: c.ff, obs: c.observaciones,
      apto: c.apto, tok: borrador ? null : randomBytes(16).toString('hex'), codigo, bor: borrador, orden, texto: c.texto, just: just || null, dias: c.dias, ta_s: c.ta_s, ta_d: c.ta_d, fc: c.fc, resp: c.resp, peso: c.peso,
      unidad: c.unidad, talla: c.talla, incluir: c.incluir, destino: c.destino, apostillar: c.apostillar, nuevo,
      cons: cons?.id ?? null, dirigido: dc?.dirigido ?? null, llegada: dc?.llegada ?? null, salida: dc?.salida ?? null }, cx);
    return { id: fila!.id, numero };
  });
  await log(q, 'crear_certificado', `Certificado ${r.numero ?? `#${r.id} (borrador)`} creado para paciente ID ${pac} a nombre del médico ID ${c.medico_ref_id}${cons ? ` en la consulta #${cons.id}` : ''}${renov ? ` (renueva certificado #${renov})` : ''}`, p, r.id);
  if (!r.numero) return { ok: true, borrador: true, msg: 'Borrador guardado. Revísalo y pulsa «Emitir» para numerarlo y firmarlo.', cert_id: r.id, numero: null };
  return { ok: true, msg: `Certificado ${r.numero} emitido exitosamente.`, cert_id: r.id, numero: r.numero };
}

const HIST = ['diagnostico', 'observaciones', 'apto', 'medico_ref_id', 'reposo_dias', 'fecha_inicio', 'fecha_fin', 'dias_vigencia', 'texto_personalizado', 'idioma_certificado', 'destino_pais', 'apostillar',
  'dirigido_a', 'hora_llegada', 'hora_salida'] as const;
const str = (v: unknown) => (v == null ? '' : typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
async function historial(q: Quien, id: number, antes: I, despues: I) {
  for (const k of Object.keys(despues)) if (str(antes[k]) !== str(despues[k]))
    await ej(`INSERT INTO documentos.certificado_historial (certificado_id, usuario_id, campo, valor_anterior, valor_nuevo, creado_en) VALUES (:id, :u, :k, :a, :n, now())`,
      { id, u: q.uid, k, a: str(antes[k]), n: str(despues[k]) });
}

export async function editar(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'));
  const id = Number(i.cert_id) || 0;
  if (!id) throw err('ID de certificado inválido.');
  const a = await uno<I>(`SELECT *, fecha_inicio::text AS fecha_inicio, fecha_fin::text AS fecha_fin, fecha_emision::date::text AS fem,
    to_char(hora_llegada, 'HH24:MI') AS hora_llegada, to_char(hora_salida, 'HH24:MI') AS hora_salida FROM documentos.certificados WHERE id = :id AND estado IN ('activo', 'borrador') AND deleted_at IS NULL`, { id });
  if (!a) throw err('Certificado no encontrado o ya anulado.');
  const cons = await ligarEmitido(q, a.consulta_id, Number(a.paciente_id), a.estado === 'activo' && a.medico_ref_id), dc = camposDeConsulta(String(a.tipo_certificado), i);
  const c = { ...(await comunes(i)), ...(cons && { medico_ref_id: cons.medico }), ...(dc && { reposo: dc.reposo, fi: dc.fi, ff: dc.ff, dias: null }) };
  revisar(String(a.tipo_certificado), i, c);
  if (a.estado === 'activo') for (const m of new Set([Number(a.medico_ref_id), Number(c.medico_ref_id)])) await exigirFirma(q, m);
  if (APTITUD_DE_EVAL.includes(String(a.tipo_certificado)) && Number(a.evaluacion_id)) {
    const ap = (await uno<{ a: string | null }>(`SELECT aptitud AS a FROM clinico.evaluaciones WHERE id = :e`, { e: Number(a.evaluacion_id) }))?.a;
    if (ap) c.apto = ap !== 'no_apto';
  }
  const extra = { dirigido_a: dc?.dirigido ?? null, hora_llegada: dc?.llegada ?? null, hora_salida: dc?.salida ?? null };
  // Corrección: el CRM recalculaba «vence» desde HOY al editar; aquí se cuenta desde la emisión
  await ej(`UPDATE documentos.certificados SET diagnostico = :dx, reposo_dias = :reposo, fecha_inicio = :fi, fecha_fin = :ff, observaciones = :obs, apto = :apto,
      texto_personalizado = :texto, idioma_certificado = :idioma, medico_ref_id = :med, dias_vigencia = :dias, fecha_vencimiento = (:fem)::date + :dias::int,
      sv_ta_sistolica = :ta_s, sv_ta_diastolica = :ta_d, sv_fc = :fc, sv_resp = :resp, sv_peso = :peso, sv_peso_unidad = :unidad, sv_talla = :talla, sv_incluir_en_pdf = :incluir,
      dirigido_a = :dirigido_a, hora_llegada = :hora_llegada, hora_salida = :hora_salida, destino_pais = :destino, apostillar = :apostillar OR apostilla_ruta IS NOT NULL, pdf_hash = NULL, pdf_ruta = NULL, pdf_generado_en = NULL, actualizado_en = now() WHERE id = :id`, {
    ...extra, id, dx: c.diagnostico, reposo: c.reposo, fi: c.fi, ff: c.ff, obs: c.observaciones, apto: c.apto, texto: c.texto, idioma: c.idioma, med: c.medico_ref_id, dias: c.dias, fem: a.fem,
    ta_s: c.ta_s, ta_d: c.ta_d, fc: c.fc, resp: c.resp, peso: c.peso, unidad: c.unidad, talla: c.talla, incluir: c.incluir, destino: c.destino, apostillar: c.apostillar });
  await historial(q, id, a, { diagnostico: c.diagnostico, observaciones: c.observaciones, apto: c.apto, medico_ref_id: c.medico_ref_id, reposo_dias: c.reposo, fecha_inicio: c.fi,
    ...extra, fecha_fin: c.ff, dias_vigencia: c.dias, texto_personalizado: c.texto, idioma_certificado: c.idioma, destino_pais: c.destino, apostillar: c.apostillar || a.apostilla_ruta != null } satisfies Record<(typeof HIST)[number], unknown>);
  await log(q, 'editar_certificado', `Certificado ${a.numero_certificado ?? `#${id} (borrador)`} editado`, p, id);
  return { ok: true, msg: 'Certificado actualizado correctamente.', cert_id: id };
}

export async function anular(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_anular_certificados'));
  const id = Number(i.cert_id) || 0, motivo = txt(i.motivo, 500);
  if (!id) throw err('ID inválido.');
  if (!motivo) throw err('El motivo de anulación es obligatorio.');
  const a = await uno<{ n: string }>(`SELECT coalesce(numero_certificado, 'en borrador') AS n FROM documentos.certificados WHERE id = :id AND estado IN ('activo', 'borrador') AND deleted_at IS NULL`, { id });
  if (!a) throw err('Certificado no encontrado o ya anulado.');
  await ej(`UPDATE documentos.certificados SET estado = 'anulado', motivo_anulacion = :m, fecha_anulacion = now(), actualizado_en = now() WHERE id = :id`, { id, m: motivo });
  await log(q, 'anular_certificado', `Certificado ${a.n} anulado. Motivo: ${motivo}`, p, id);
  return { ok: true, msg: `Certificado ${a.n} anulado correctamente.` };
}

/** Mover a la papelera (uno o varios, máx. 200): se marcan con deleted_at (60 días para restaurar). */
export async function papelera(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_certificados'));
  const ids = [...new Set(String(i.ids ?? i.cert_id ?? '').split(',').map(Number).filter((x) => x > 0))].slice(0, 200);
  if (!ids.length) throw err('No se proporcionaron IDs válidos.');
  const motivo = txt(i.motivo, 500) || (ids.length > 1 ? 'Eliminación masiva' : '');
  const rows = await sel<{ id: number; n: string }>(`UPDATE documentos.certificados SET deleted_at = now(), deleted_by = :u, motivo_borrado = :m WHERE id IN (:ids) AND deleted_at IS NULL
    RETURNING id::int, coalesce(numero_certificado, 'en borrador') AS n`, { ids, u: q.uid, m: motivo || null });
  if (!rows.length) throw err('No se pudo eliminar ningún certificado.');
  for (const r of rows) await log(q, 'eliminar_certificado', `Certificado ${r.n} movido a papelera. Motivo: ${motivo}`, p, r.id);
  return { ok: true, eliminados: rows.length, ids: rows.map((r) => r.id), msg: rows.length > 1 ? `${rows.length} certificado(s) movido(s) a la papelera.` : `Certificado ${rows[0]!.n} movido a la papelera.` };
}

export async function restaurar(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_restaurar_certificados') || puede(q, 'puede_eliminar_certificados'));
  const ids = (Array.isArray(i.ids) ? i.ids : String(i.ids ?? '').split(',')).map(Number).filter((x) => x > 0).slice(0, 200);
  const rows = await devolverCertificados(q, ids, p, 60);
  return { ok: true, msg: rows.length ? `${rows.length} certificado(s) restaurado(s).` : 'No hay nada que restaurar: ya no está en la papelera o su consulta se descartó.' };
}
/** Sin revisar permisos. `dias`: ventana de esta papelera; la general (pap-2) no la usa, su plazo es el de la pestaña. */
export async function devolverCertificados(q: Quien, ids: number[], p: Peticion, dias = 0) {
  const rows = await sel<{ id: number; n: string }>(`UPDATE documentos.certificados SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL, archivado_en = NULL WHERE id IN (:ids) AND deleted_at IS NOT NULL
    AND (:dias = 0 OR deleted_at > now() - make_interval(days => :dias)) AND legacy_tabla IS DISTINCT FROM 'papelera_certificados'
    AND (consulta_id IS NULL OR EXISTS (SELECT 1 FROM clinico.hc_consultas k WHERE k.id = consulta_id AND k.deleted_at IS NULL)) RETURNING id::int, coalesce(numero_certificado, 'en borrador') AS n`, { ids: ids.length ? ids : [0], dias });
  for (const r of rows) await log(q, 'restaurar_certificado', `Certificado ${r.n} restaurado de la papelera`, p, r.id);
  return rows;
}

/** Traducir un certificado ya emitido: solo idioma + cuerpo (cambiar_idioma_certificado). */
export async function cambiarIdioma(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'));
  const id = Number(i.cert_id) || 0, idi = idioma(i.idioma_certificado), texto = String(i.texto_personalizado ?? '').trim().slice(0, 20000);
  if (!id) throw err('ID de certificado inválido.');
  if (!texto) throw err('El cuerpo del certificado no puede quedar vacío.');
  if (!(await idiomaExiste(idi))) throw err('Ese idioma ya no está disponible. Elige otro.');
  const a = await uno<I>(`SELECT coalesce(numero_certificado, 'en borrador') AS numero_certificado, idioma_certificado, texto_personalizado, tipo_certificado, apto, consulta_id, paciente_id, medico_ref_id, estado FROM documentos.certificados WHERE id = :id AND estado IN ('activo', 'borrador') AND deleted_at IS NULL`, { id });
  if (!a) throw err('Certificado no encontrado o ya anulado.');
  // con-4: lo firmado en una consulta lo traduce solo quien lo firmó, y sin datos por llenar
  await ligarEmitido(q, a.consulta_id, Number(a.paciente_id), a.medico_ref_id);
  if (a.estado === 'activo') await exigirFirma(q, a.medico_ref_id);
  if (esDeConsulta(a.tipo_certificado)) sinPendientes(texto);
  else {
    // El médico y los signos ya se revisaron al emitir: aquí solo cambia el texto
    const m = motivoCert({ tipo: String(a.tipo_certificado), medico: 1, apto: a.apto !== false, texto, signos: {} });
    if (m) throw err(m);
  }
  if ((a.idioma_certificado ?? 'es') === idi && String(a.texto_personalizado ?? '').trim() === texto) throw err('No hay cambios que guardar.');
  await ej(`UPDATE documentos.certificados SET idioma_certificado = :i, texto_personalizado = :t, pdf_hash = NULL, pdf_ruta = NULL, pdf_generado_en = NULL, actualizado_en = now() WHERE id = :id`, { id, i: idi, t: texto });
  await historial(q, id, { idioma_certificado: a.idioma_certificado ?? 'es', texto_personalizado: a.texto_personalizado ?? '' }, { idioma_certificado: idi, texto_personalizado: texto });
  await log(q, 'cambiar_idioma_certificado', `Certificado ${a.numero_certificado} traducido a '${idi}'`, p, id);
  return { ok: true, msg: 'Idioma del certificado actualizado correctamente.', cert_id: id };
}

/**
 * Firma y sello del médico en el PDF de ESTE certificado, sin editarlo (pedido de Carlos): se apagan o encienden y el PDF
 * cambia al abrirlo, como en los demás módulos. «restablecer» vuelve a lo que diga Configuraciones.
 */
export async function firmaSelloPdf(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'));
  const id = Number(i.cert_id) || 0, bool = (v: unknown) => (v == null ? undefined : v === true || v === '1' || v === 1);
  const a = await uno<I>("SELECT coalesce(numero_certificado, 'en borrador') AS numero_certificado, pdf_firma, pdf_sello FROM documentos.certificados WHERE id = :id AND deleted_at IS NULL", { id });
  if (!a) throw err('Certificado no encontrado.', 404, 'no_encontrado');
  const rest = i.restablecer === true, f = rest ? null : bool(i.firma) ?? a.pdf_firma ?? null, s = rest ? null : bool(i.sello) ?? a.pdf_sello ?? null;
  await ej('UPDATE documentos.certificados SET pdf_firma = :f, pdf_sello = :s, pdf_hash = NULL, pdf_ruta = NULL, pdf_generado_en = NULL, actualizado_en = now() WHERE id = :id', { id, f, s });
  await historial(q, id, { pdf_firma: a.pdf_firma ?? '', pdf_sello: a.pdf_sello ?? '' }, { pdf_firma: f ?? '', pdf_sello: s ?? '' });
  await log(q, 'pdf_firma_sello_certificado', `Certificado ${a.numero_certificado}: firma ${f == null ? 'según Configuraciones' : f ? 'visible' : 'oculta'}, sello ${s == null ? 'según Configuraciones' : s ? 'visible' : 'oculto'}`, p, id);
  return { ok: true, msg: rest ? 'Firma y sello según Configuraciones.' : 'Listo: el PDF ya sale así.' };
}

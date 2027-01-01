import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { JOINS, codigoDoc, err, exigir, limpio, log, numDoc, puede, s, type Quien, type R } from './comun';
import { filtros } from './filtros';
import { COLS_HUELLA, huellaCompleta, huellaCorta } from './huella';
import { puntosPlantilla } from './leer';
import { opcionesDl } from './opciones';
import { asegurarSnapshot } from './snapshot';
import { disenoEnUso } from '../docmed/diseno';

/** Escrituras: crear_pendiente, guardar_firma, evento, revocar, anular y papelera. */
type I = Record<string, unknown>;
export async function evento(doc: number, tipo: string, detalle: string, uid: number | null, c?: Cliente) {
  await ej(`INSERT INTO documentos.medico_legal_eventos (doc_id, tipo, detalle, usuario_id, creado_en) VALUES (:d, :t, :x, :u, now())`,
    { d: doc, t: tipo.toLowerCase().replace(/[^a-z_]/g, '').slice(0, 30), x: detalle.slice(0, 255), u: uid }, c).catch(() => 0);
}
async function docVivo(id: number) {
  if (!id) throw err('Documento inválido.');
  const d = await uno<R>(`SELECT d.*, d.id::int AS id FROM documentos.medico_legales d WHERE d.id = :id AND d.deleted_at IS NULL`, { id });
  if (!d) throw err('Documento no encontrado o en la papelera.', 404, 'no_encontrado');
  return d;
}
async function procValido(v: unknown) {
  const p = s(v).trim().slice(0, 200);
  if (!p) return '';
  if (!(await uno(`SELECT 1 FROM finanzas.items WHERE nombre = :n AND tipo_item = 'servicio' AND coalesce(activo,true) AND deleted_at IS NULL`, { n: p })))
    throw err('El procedimiento seleccionado no es válido o ya no está activo.');
  return p;
}
/** Médico elegido → id y firma: la pantalla o, si no, el que firmó la evaluación médica. */
async function medicoElegido(id: number, evalId: number | null) {
  if (id > 0) { const m = await uno<R>(`SELECT id::int, firma FROM clinico.medicos WHERE id = :id`, { id }); if (m) return { id: Number(m.id), firma: (m.firma as string) || null }; }
  if (evalId) { const m = await uno<R>(`SELECT m.id::int, m.firma FROM clinico.evaluaciones e JOIN clinico.medicos m ON m.id = e.medico_firma_id WHERE e.id = :e`, { e: evalId });
    if (m) return { id: Number(m.id), firma: (m.firma as string) || null }; }
  return { id: null as number | null, firma: null as string | null };
}

export async function crearPendiente(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_crear_documentos_legales'));
  const pac = Number(i.patient_id) || 0, evalId = Number(i.eval_id) || null;
  let tpl = Number(i.template_id) || 0;
  if (!tpl && /^[a-z0-9_-]+$/.test(s(i.slug))) tpl = Number((await uno<R>(`SELECT id FROM documentos.medico_legal_plantillas WHERE slug = :s AND coalesce(activo,true) AND deleted_at IS NULL`, { s: i.slug }))?.id) || 0;
  if (!(await uno(`SELECT 1 FROM clinico.pacientes WHERE id = :p AND activo AND deleted_at IS NULL`, { p: pac }))) throw err('Paciente no encontrado.', 404);
  if (!(await uno(`SELECT 1 FROM documentos.medico_legal_plantillas WHERE id = :t AND coalesce(activo,true) AND deleted_at IS NULL`, { t: tpl }))) throw err('Elige un tipo de documento activo.');
  const proc = await procValido(i.procedimiento), med = await medicoElegido(Number(i.medico_id) || 0, evalId);
  const r = await uno<{ id: number }>(`INSERT INTO documentos.medico_legales (paciente_id, template_id, evaluacion_id, medico_id, firma_paciente, firma_medico, nombre_paciente_firmado,
      procedimiento, fecha_firma, ip_firmante, user_agent_firmante, estado, creado_por, creado_en)
    VALUES (:pac, :tpl, :ev, :med, '', :fm, '', :proc, now(), '', '', 'pendiente', :u, now()) RETURNING id::int`, { pac, tpl, ev: evalId, med: med.id, fm: med.firma, proc, u: q.uid });
  const id = r!.id;
  await evento(id, 'creado', 'Preparado para firmar más tarde', q.uid);
  await log(q, 'crear_pendiente', `Doc #${id} preparado (por firmar)`, p, id);
  return { ok: true, doc_id: id, codigo: codigoDoc(numDoc({ id }), new Date().toISOString()), msg: 'Documento listo «por firmar».' };
}

const PNG = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
function firmaPng(v: unknown, quien: string) {
  const t = s(v);
  if (!t) return '';
  if (!PNG.test(t)) throw err(`Formato de firma inválido (${quien}).`);
  if (t.length > 1_500_000) throw err(`La firma (${quien}) es demasiado grande. Límpiala y fírmala de nuevo.`);
  if (!Buffer.from(t.slice(22), 'base64').subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) throw err(`La firma (${quien}) no es una imagen válida.`);
  return t;
}

/** Firma (pendiente o nuevo) con todas las reglas de Configuraciones; congela el texto y sella la huella SHA-256. */
export async function guardarFirma(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_crear_documentos_legales'));
  const docPend = Number(i.doc_id) || 0;
  let pac = Number(i.patient_id) || 0, tpl = Number(i.template_id) || 0, evalId = Number(i.eval_id) || null, pend: R | null = null;
  if (docPend) {
    pend = await docVivo(docPend);
    if (pend.estado !== 'pendiente') throw err('Este documento ya fue firmado o anulado.', 409, 'ya_firmado');
    pac = Number(pend.paciente_id); tpl = Number(pend.template_id); evalId = Number(pend.evaluacion_id) || evalId;
  }
  const t = await uno<R>(`SELECT id, puntos_confirmar FROM documentos.medico_legal_plantillas WHERE id = :t`, { t: tpl });
  if (!pac || !t) throw err('Datos incompletos: paciente y tipo de documento son requeridos.');
  if (!(await uno(`SELECT 1 FROM clinico.pacientes WHERE id = :p`, { p: pac }))) throw err('Paciente no encontrado.', 404);
  const firmaPac = firmaPng(i.firma_paciente, 'paciente');
  if (!firmaPac) throw err('Falta la firma.');
  let nombreFirma = limpio(i.nombre_paciente_firmado, 255);
  let proc = 'procedimiento' in i || !pend ? await procValido(i.procedimiento) : s(pend.procedimiento);
  if (pend && !proc && pend.procedimiento) proc = s(pend.procedimiento);
  const rep = i.firmante_tipo === 'representante';
  let fNom: string | null = null, fCed: string | null = null, fPar: string | null = null;
  if (rep) {
    fNom = limpio(i.firmante_nombre, 160); fCed = limpio(i.firmante_cedula, 40); fPar = limpio(i.firmante_parentesco, 60);
    if (!fNom || !fPar) throw err('Escribe el nombre del representante y su parentesco o condición (madre, tutor legal…).');
    if (!nombreFirma) nombreFirma = fNom;
  }
  let tNom: string | null = limpio(i.testigo_nombre, 160) || null, tCed: string | null = limpio(i.testigo_cedula, 40) || null, tFir: string | null = firmaPng(i.firma_testigo, 'testigo') || null;
  if (tNom && !tFir) throw err('Falta la firma del testigo (o quita su nombre).');
  if (!tNom) { tCed = null; tFir = null; }
  const o = await opcionesDl();
  if (o.dl_testigo === 'oculto') { tNom = tCed = tFir = null; }
  if (o.dl_testigo === 'obligatorio' && !tNom) throw err('Este documento lleva la firma de un testigo: escribe su nombre y que firme.');
  if (rep && o.dl_rep_cedula_req && !fCed) throw err('Escribe la cédula del representante.');
  if (o.dl_medico_req && !(Number(i.medico_id) > 0) && !pend?.medico_id && !evalId) throw err('Elige el médico que realiza el procedimiento.');
  const puntosTpl = puntosPlantilla(t.puntos_confirmar);
  let pin: unknown = i.puntos_confirmados ?? '[]';
  if (typeof pin === 'string') { try { pin = JSON.parse(pin); } catch { pin = []; } }
  const puntosIn = (Array.isArray(pin) ? pin : []).map((x) => s(x).trim().slice(0, 200));
  for (const pt of puntosTpl) if (!puntosIn.includes(pt)) throw err(`Falta confirmar: «${pt}».`);
  const puntosJson = puntosTpl.length ? JSON.stringify(puntosTpl) : null;
  const modo = i.modo_firma === 'paciente' ? 'paciente' : 'pad', lectura = Math.max(0, Math.min(86400, Math.trunc(Number(i.lectura_seg) || 0))) || null;
  let med = await medicoElegido(Number(i.medico_id) || 0, evalId);
  if (!med.id && pend?.medico_id) med = { id: Number(pend.medico_id), firma: (pend.firma_medico as string) || null };
  const ip = s(p.ip).slice(0, 45), ua = s(p.ua).slice(0, 500);
  const v = { med: med.id, fp: firmaPac, fm: med.firma, nf: nombreFirma, proc, ip, ua, modo, lect: lectura, pts: puntosJson, ft: rep ? 'representante' : 'paciente',
    fn: fNom, fc: fCed, fpar: fPar, tn: tNom, tc: tCed, tf: tFir,
    // doc-4b: el diseño de la hoja con el que sale (fuera de la huella: solo cambia cómo se ve, no lo firmado)
    dis: (await disenoEnUso('medicolegal'))?.id ?? null };
  const id = await tx(async (c) => {
    let docId: number;
    if (pend) {
      const nn = await ej(`UPDATE documentos.medico_legales SET medico_id = :med, firma_paciente = :fp, firma_medico = :fm, nombre_paciente_firmado = :nf, procedimiento = :proc,
          fecha_firma = date_trunc('second', now()), ip_firmante = :ip, user_agent_firmante = :ua, estado = 'firmado', contenido_snapshot = NULL, modo_firma = :modo, lectura_seg = :lect,
          puntos_confirmados = :pts, firmante_tipo = :ft, firmante_nombre = :fn, firmante_cedula = :fc, firmante_parentesco = :fpar, testigo_nombre = :tn, testigo_cedula = :tc,
          firma_testigo = :tf, diseno_id = :dis WHERE id = :id AND estado = 'pendiente' AND deleted_at IS NULL`, { ...v, id: docPend }, c);
      if (!nn) throw err('Este documento ya fue firmado en otra pantalla.', 409, 'ya_firmado');
      docId = docPend;
    } else {
      docId = (await uno<{ id: number }>(`INSERT INTO documentos.medico_legales (paciente_id, template_id, evaluacion_id, medico_id, firma_paciente, firma_medico, nombre_paciente_firmado,
          procedimiento, fecha_firma, ip_firmante, user_agent_firmante, estado, creado_por, creado_en, modo_firma, lectura_seg, puntos_confirmados, firmante_tipo, firmante_nombre,
          firmante_cedula, firmante_parentesco, testigo_nombre, testigo_cedula, firma_testigo, diseno_id)
        VALUES (:pac, :tpl, :ev, :med, :fp, :fm, :nf, :proc, date_trunc('second', now()), :ip, :ua, 'firmado', :u, now(), :modo, :lect, :pts, :ft, :fn, :fc, :fpar, :tn, :tc, :tf, :dis)
        RETURNING id::int`, { ...v, pac, tpl, ev: evalId, u: q.uid }, c))!.id;
      await evento(docId, 'creado', '', q.uid, c);
    }
    await asegurarSnapshot(docId, c);
    const row = await uno<R>(`SELECT d.*, ${COLS_HUELLA} ${JOINS} WHERE d.id = :id`, { id: docId }, c);
    await ej(`UPDATE documentos.medico_legales SET hash_integridad = :h WHERE id = :id`, { id: docId, h: huellaCompleta(row!) }, c);
    return docId;
  });
  const row = (await uno<R>(`SELECT d.*, ${COLS_HUELLA} ${JOINS} WHERE d.id = :id`, { id }))!;
  if (modo === 'paciente' && lectura) await evento(id, 'lectura', `Leído en ${Math.floor(lectura / 60) ? `${Math.floor(lectura / 60)} min ` : ''}${lectura % 60} s${puntosTpl.length ? ` · ${puntosTpl.length} ${puntosTpl.length === 1 ? 'punto confirmado' : 'puntos confirmados'}` : ''}`, q.uid);
  const quien = rep ? `por representante (${fPar})` : 'por el paciente';
  await evento(id, 'firmado', `Firmado ${quien}${modo === 'paciente' ? ' en modo paciente' : ' en pad'}${tNom ? ' · con testigo' : ''}`, q.uid);
  await evento(id, 'pdf', 'Huella SHA-256 sellada · PDF generado', q.uid);
  await log(q, 'firmar_documento', `Doc #${id} firmado ${quien}`, p, id);
  return { ok: true, doc_id: id, codigo: codigoDoc(numDoc(row), row.ftxt), hash: s(row.hash_integridad), huella: huellaCorta(row), msg: 'Documento firmado y guardado.' };
}

export async function registrarEvento(q: Quien, i: I) {
  exigir(puede(q, 'puede_ver_documentos_legales'));
  const d = await docVivo(Number(i.doc_id) || 0);
  const P: Record<string, string> = { entregado: 'Entregado al paciente (modo paciente)', devuelto: 'El paciente devolvió el dispositivo sin firmar', impreso: 'PDF impreso',
    regenerado: 'PDF regenerado' };
  if (!P[s(i.tipo)]) throw err('Evento no reconocido.');
  await evento(Number(d.id), s(i.tipo), P[s(i.tipo)]!, q.uid);
  return { ok: true };
}

export async function revocar(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_crear_documentos_legales'));
  const d = await docVivo(Number(i.doc_id) || 0);
  if (d.estado !== 'firmado' || d.revocado_at) throw err('Solo se puede revocar un documento firmado y vigente.', 409);
  const m = limpio(i.motivo, 255);
  if (m.length < 4) throw err('Escribe el motivo de la revocación (lo que dijo el paciente).');
  await ej(`UPDATE documentos.medico_legales SET revocado_at = now(), revocado_motivo = :m, revocado_por = :u WHERE id = :id`, { id: d.id, m, u: q.uid });
  await evento(Number(d.id), 'revocado', m, q.uid);
  await log(q, 'revocar', `Doc #${d.id} revocado: ${m}`, p, Number(d.id));
  return { ok: true, msg: 'Consentimiento revocado. El PDF ahora lleva la marca «REVOCADO».' };
}

export async function anular(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_crear_documentos_legales'));
  const d = await docVivo(Number(i.doc_id) || 0);
  if (d.estado === 'anulado') throw err('El documento ya estaba anulado.', 409);
  const m = limpio(i.motivo, 255) || 'Sin motivo indicado';
  await ej(`UPDATE documentos.medico_legales SET estado = 'anulado', anulado_at = now(), anulado_motivo = :m, anulado_por = :u WHERE id = :id`, { id: d.id, m, u: q.uid });
  await evento(Number(d.id), 'anulado', m, q.uid);
  await log(q, 'anular', `Doc #${d.id} anulado: ${m}`, p, Number(d.id));
  return { ok: true, msg: 'Documento anulado.' };
}

/** Papelera: uno, varios (ids) o todo el filtro (todos=1). Se puede deshacer. */
export async function papelera(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_documentos_legales'));
  let ids = (Array.isArray(i.ids) ? i.ids : s(i.ids ?? i.doc_id).split(',')).map(Number).filter((x) => x > 0);
  if (i.todos) { const { where, p: fp } = filtros(i as Record<string, string>); ids = (await sel<{ id: number }>(`SELECT d.id::int ${JOINS} WHERE ${where}`, fp)).map((r) => r.id); }
  if (!ids.length) throw err('No se recibieron documentos.');
  const rows = await sel<{ id: number }>(`UPDATE documentos.medico_legales SET deleted_at = now(), deleted_by = :u WHERE id IN (:ids) AND deleted_at IS NULL RETURNING id::int`, { ids, u: q.uid });
  for (const r of rows) await evento(r.id, 'papelera', 'Enviado a la papelera', q.uid);
  await log(q, ids.length > 1 ? 'eliminar_masivo' : 'eliminar', `${rows.length} documento(s) legales enviados a la papelera`, p, rows.length === 1 ? rows[0]!.id : undefined);
  return { ok: true, ids: rows.map((r) => r.id), msg: rows.length === 1 ? 'Documento enviado a la papelera.' : `${rows.length} documento(s) enviado(s) a la papelera.` };
}
export async function restaurar(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_documentos_legales'));
  const ids = (Array.isArray(i.ids) ? i.ids : s(i.ids).split(',')).map(Number).filter((x) => x > 0);
  const n = await devolverLegales(q, ids, p);
  return { ok: true, msg: `${n} documento(s) restaurado(s).` };
}
/** Sin revisar permisos: los revisa quien llama (esta papelera o la general, pap-2). */
export async function devolverLegales(q: Quien, ids: number[], p: Peticion) {
  const rows = await sel<{ id: number }>(`UPDATE documentos.medico_legales SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL, archivado_en = NULL WHERE id IN (:ids) AND deleted_at IS NOT NULL RETURNING id::int`, { ids: ids.length ? ids : [0] });
  if (rows.length) await log(q, 'restaurar', `${rows.length} documento(s) legales restaurados`, p, rows.length === 1 ? rows[0]!.id : undefined);
  return rows.length;
}

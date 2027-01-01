import { randomBytes } from 'node:crypto';
import type { MedDoc } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgBool } from '../acceso/config';
import { ligarConsulta, ligarEmitido } from '../consultorio/ligar';
import { exigirFirma } from '../medicos/autorizados';
import { err, exigir, log, puede, vigDefecto, type Quien } from './comun';
import { tipoDoc, tiposDoc } from './tipos';
import { contenidoDe, guardarVersion } from './versiones';
import { clasificar, signosLimpiar, sumar, txt } from './util';

/**
 * Escrituras de Recetas y Órdenes (crear, editar_indicacion, repetir, anular_indicacion,
 * eliminar_indicacion / eliminar_masivo y restaurar). Lo borrado queda con deleted_at (nunca se pierde) y todo va a la bitácora.
 * Mejora: el número (PREFIJO-AAAA-NNNN) se reserva con un candado por prefijo: dos médicos a la vez no chocan.
 */
type In = Record<string, unknown>;
const esFecha = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export function medsLimpiar(raw: unknown): MedDoc[] {
  const l = Array.isArray(raw) ? raw : typeof raw === 'string' ? (() => { try { return JSON.parse(raw) as unknown[]; } catch { return []; } })() : [];
  const out: MedDoc[] = [];
  for (const m of l as Record<string, unknown>[]) {
    const nombre = txt(m?.nombre_medicamento, 200);
    if (!nombre) continue;
    out.push({ vademecum_id: Number(m.vademecum_id) || null, nombre_medicamento: nombre, principio_activo: txt(m.principio_activo, 200), concentracion: txt(m.concentracion, 100),
      forma_farmaceutica: txt(m.forma_farmaceutica, 60), es_controlado: !!m.es_controlado && m.es_controlado !== '0', dosis: txt(m.dosis, 100),
      via_administracion: txt(m.via_administracion, 40) || 'oral', frecuencia: txt(m.frecuencia, 100), duracion: txt(m.duracion, 100),
      cantidad_total: txt(m.cantidad_total, 60), instrucciones_esp: txt(m.instrucciones_esp, 255) });
  }
  return out.slice(0, 30);
}
const exigirPosologia = (meds: MedDoc[]) => { for (const m of meds) if (!m.dosis || !m.frecuencia || !m.duracion) throw err(`«${m.nombre_medicamento}» necesita dosis, frecuencia y duración.`); };

/** Paciente activo, médico activo (→ su usuario) y fecha: lo común a emitir y editar. */
async function base(i: In) {
  const pac = Number(i.paciente_id) || 0, med = Number(i.medico_id) || 0, fecha = i.fecha_emision;
  if (!pac) throw err('Selecciona un paciente.');
  if (!med) throw err('Selecciona un médico.');
  if (!esFecha(fecha)) throw err('Indica una fecha de emisión válida.');
  if (!(await uno('SELECT 1 FROM clinico.pacientes WHERE id = :id AND activo AND deleted_at IS NULL', { id: pac }))) throw err('Paciente no encontrado o inactivo.');
  const m = await uno<{ usuario_id: number | null }>('SELECT usuario_id FROM clinico.medicos WHERE id = :id AND activo AND deleted_at IS NULL', { id: med });
  if (!m) throw err('Médico no encontrado o inactivo.');
  return { pac, med, usuario: m.usuario_id, fecha, dx: txt(i.diagnostico, 255) || null, signos: signosLimpiar(i.signos) };
}

/** ¿Ya se aplicó la migración 017 (vademecum_id → documentos.medicamentos)? Antes de eso el enlace se omite (no rompe). */
let m17: Promise<boolean> | null = null;
const hay017 = () => (m17 ??= uno<{ n: number }>(`SELECT count(*)::int AS n FROM pg_constraint WHERE conname = 'indicacion_medicamentos_medicamento_fk'`)
  .then((r) => Number(r?.n ?? 0) > 0).catch(() => false));

async function insertarMeds(c: Cliente, id: number, meds: MedDoc[]) {
  const enlazar = await hay017();
  for (const [k, m] of meds.entries())
    await ej(`INSERT INTO documentos.indicacion_medicamentos (indicacion_id, vademecum_id, orden, nombre_medicamento, principio_activo, concentracion, forma_farmaceutica, es_controlado,
        dosis, via_administracion, frecuencia, duracion, cantidad_total, instrucciones_esp, creado_en)
      VALUES (:id, :v, :o, :n, :pa, :co, :ff, :ec, :d, :via, :f, :du, :ct, :ie, now())`,
    { id, v: enlazar ? m.vademecum_id ?? null : null, o: k + 1, n: m.nombre_medicamento, pa: m.principio_activo || null, co: m.concentracion || null, ff: m.forma_farmaceutica || null, ec: !!m.es_controlado,
      d: m.dosis, via: m.via_administracion || 'oral', f: m.frecuencia, du: m.duracion, ct: m.cantidad_total || null, ie: m.instrucciones_esp || null }, c);
}

interface Nuevo { tipo: string; grupo: string | null; pac: number; med: number | null; usuario: number | null; fecha: string; cuerpo: string; dx: string | null; signos: string | null; cons?: number | null }
async function insertar(c: Cliente, d: Nuevo, uid: number) {
  const t = await tipoDoc(d.tipo), dias = await vigDefecto(), pre = `${t.prefijo}-${d.fecha.slice(0, 4)}-`;
  await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `docmed_${pre}` }, c);
  const n = Number((await uno<{ n: number }>(`SELECT coalesce(max(nullif(regexp_replace(substr(numero_indicacion, :l), '\\D', '', 'g'), '')::bigint), 0) + 1 AS n
      FROM documentos.indicaciones WHERE numero_indicacion LIKE :p`, { l: pre.length + 1, p: `${pre}%` }, c))?.n ?? 1);
  const numero = `${pre}${String(n).padStart(4, '0')}`;
  const id = Number((await uno<{ id: number }>(`INSERT INTO documentos.indicaciones (numero_indicacion, tipo, grupo, paciente_id, medico_usuario_id, medico_ref_id, fecha_emision, cuerpo, diagnostico, signos,
      qr_token, estado, veces_impresa, creado_por, creado_en, actualizado_en, fecha_vencimiento, dias_vigencia, consulta_id, plantilla_id)
    VALUES (:numero, :tipo, :grupo, :pac, :usuario, :med, :fecha, :cuerpo, :dx, :signos, :qr, 'activa', 0, :uid, now(), now(), :vence, :dias, :cons,
      (SELECT pl.id FROM documentos.plantillas pl WHERE :nuevo AND pl.tipo = 'receta' AND pl.idioma = 'es' AND pl.estado = 'publicada' AND pl.deleted_at IS NULL LIMIT 1)) RETURNING id`,
  { ...d, cons: d.cons ?? null, numero, qr: randomBytes(16).toString('hex'), uid, vence: sumar(d.fecha, dias), dias, nuevo: await cfgBool('indicacion_diseno_nuevo', false) }, c))!.id);
  return { id, numero, tipo: d.tipo, label: t.label };
}

export async function emitir(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_crear_indicaciones'), 'No tienes permiso para emitir documentos.');
  // con-4: desde la consulta firma siempre su médico
  const cons = await ligarConsulta(q, i.consulta_id, Number(i.paciente_id) || 0);
  const b = await base(cons ? { ...i, medico_id: cons.medico } : i);
  await exigirFirma(q, b.med);
  const tipos = new Map((await tiposDoc()).map((t) => [t.clave, t]));
  const meds = medsLimpiar(i.medicamentos);
  const docs: { tipo: string; cuerpo: string }[] = [];
  for (const d of (Array.isArray(i.docs) ? i.docs : []) as Record<string, unknown>[]) {
    const tipo = String(d?.tipo ?? ''), cuerpo = String(d?.cuerpo ?? '').trim().slice(0, 20000);
    if (tipo === 'receta' || !tipos.has(tipo) || !cuerpo) continue;
    if (cuerpo.length < 3) throw err(`La indicación de «${tipos.get(tipo)!.label}» es demasiado corta.`);
    docs.push({ tipo, cuerpo });
  }
  if (meds.length) { exigirPosologia(meds); docs.push({ tipo: 'receta', cuerpo: '' }); }
  if (!docs.length) throw err('No hay nada que emitir: escribe una indicación o agrega al menos un medicamento.');
  const grupo = docs.length > 1 ? randomBytes(8).toString('hex') : null;
  const creados = await tx(async (c) => {
    const out = [];
    for (const d of docs) {
      const x = await insertar(c, { ...d, grupo, pac: b.pac, med: b.med, usuario: b.usuario, fecha: b.fecha, dx: b.dx, signos: b.signos, cons: cons?.id }, q.uid);
      if (d.tipo === 'receta') await insertarMeds(c, x.id, meds);
      out.push(x);
    }
    return out;
  });
  for (const x of creados) await log(q, 'crear', `${x.label} ${x.numero} emitida a nombre del médico ID ${b.med}${cons ? ` en la consulta #${cons.id}` : ''}`, p, x.id);
  return { ok: true as const, msg: creados.length === 1 ? `${creados[0]!.label} ${creados[0]!.numero} emitida.` : `${creados.length} documentos emitidos.`, docs: creados, paciente_id: b.pac, grupo };
}

export async function editar(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_editar_indicaciones'), 'No tienes permiso para editar documentos.');
  const id = Number(i.id) || 0;
  const a = await uno<Record<string, unknown>>('SELECT * FROM documentos.indicaciones WHERE id = :id AND deleted_at IS NULL', { id });
  if (!a) throw err('Documento no encontrado.', 404, 'no_encontrado');
  if (a.estado === 'anulada') throw err('No se puede editar un documento anulado.');
  // con-4: lo emitido desde una consulta lo corrige su médico, sin cambiarle el paciente ni la firma
  const cons = await ligarEmitido(q, a.consulta_id, Number(a.paciente_id), a.medico_ref_id);
  const b = await base(cons ? { ...i, paciente_id: a.paciente_id, medico_id: cons.medico } : i), tipo = String(a.tipo ?? 'general');
  for (const m of new Set([Number(a.medico_ref_id), b.med])) await exigirFirma(q, m);
  let cuerpo = String(i.cuerpo ?? '').trim().slice(0, 20000), meds = medsLimpiar(i.medicamentos);
  exigirPosologia(meds);
  if (tipo === 'receta') { if (!meds.length) throw err('Una receta necesita al menos un medicamento.'); cuerpo = ''; }
  else if (tipo === 'general') { if (!cuerpo && !meds.length) throw err('Escribe la indicación o agrega un medicamento.'); }
  else { if (cuerpo.length < 3) throw err('La indicación es demasiado corta.'); meds = []; }
  const dias = Math.max(1, Math.min(365, Number(a.dias_vigencia) || (await vigDefecto())));
  const version = await tx(async (c) => {
    const antes = await contenidoDe(id, c, true);
    await ej(`UPDATE documentos.indicaciones SET paciente_id = :pac, medico_usuario_id = :usuario, medico_ref_id = :med, fecha_emision = :fecha, cuerpo = :cuerpo, diagnostico = :dx, signos = :signos,
        fecha_vencimiento = :vence, dias_vigencia = :dias, actualizado_en = now() WHERE id = :id`, { ...b, cuerpo, vence: sumar(b.fecha, dias), dias, id }, c);
    await ej(`UPDATE documentos.indicacion_medicamentos SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Documento editado' WHERE indicacion_id = :id AND deleted_at IS NULL`, { id, u: q.uid }, c);
    await insertarMeds(c, id, meds);
    return guardarVersion(c, id, antes, q.uid);
  });
  await log(q, 'editar', `Documento ${a.numero_indicacion} actualizado${version ? `; la versión ${version} queda guardada` : ', sin cambios'}`, p, id);
  return { ok: true as const, msg: `${a.numero_indicacion} actualizado.`, id, paciente_id: b.pac };
}

export async function repetir(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_crear_indicaciones'), 'No tienes permiso para emitir documentos.');
  const id = Number(i.id) || 0;
  const o = await uno<Record<string, unknown>>('SELECT * FROM documentos.indicaciones WHERE id = :id AND deleted_at IS NULL', { id });
  if (!o) throw err('Documento no encontrado.', 404, 'no_encontrado');
  await exigirFirma(q, o.medico_ref_id);
  const meds = medsLimpiar(await sel('SELECT * FROM documentos.indicacion_medicamentos WHERE indicacion_id = :id AND deleted_at IS NULL ORDER BY orden', { id }));
  const tipo = String(o.tipo ?? clasificar(String(o.cuerpo ?? ''), meds.length));
  const hoy = new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
  const d = await tx(async (c) => {
    const x = await insertar(c, { tipo, grupo: null, pac: Number(o.paciente_id), med: o.medico_ref_id == null ? null : Number(o.medico_ref_id),
      usuario: o.medico_usuario_id == null ? null : Number(o.medico_usuario_id), fecha: hoy, cuerpo: String(o.cuerpo ?? ''), dx: (o.diagnostico as string) ?? null, signos: null }, q.uid);
    await insertarMeds(c, x.id, meds);
    return x;
  });
  await log(q, 'crear', `${d.label} ${d.numero} re-emitida desde ${o.numero_indicacion} a nombre del médico ID ${o.medico_ref_id ?? 'sin dato'}`, p, d.id);
  return { ok: true as const, msg: `Se emitió ${d.numero} con la fecha de hoy.`, doc: d, paciente_id: Number(o.paciente_id) };
}

export async function anular(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_indicaciones'), 'No tienes permiso para anular documentos.');
  const id = Number(i.id) || 0, motivo = txt(i.motivo, 255);
  const r = await uno<{ numero_indicacion: string }>(`UPDATE documentos.indicaciones SET estado = 'anulada', actualizado_en = now() WHERE id = :id AND estado <> 'anulada' AND deleted_at IS NULL
      RETURNING numero_indicacion`, { id });
  if (!r) throw err('El documento no existe o ya estaba anulado.');
  await log(q, 'anular', `Documento ${r.numero_indicacion} anulado. Motivo: ${motivo || 'N/A'}`, p, id);
  return { ok: true as const, msg: 'Documento anulado: ya no tiene validez médica (el QR lo indicará).' };
}

/** A la papelera (uno o varios, hasta 200): queda marcado como borrado, con quién y por qué. */
export async function papelera(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_indicaciones'), 'No tienes permiso para enviar documentos a la papelera.');
  const ids = [...new Set((Array.isArray(i.ids) ? i.ids : [i.id]).map(Number).filter((x) => x > 0))].slice(0, 200);
  if (!ids.length) throw err('No se indicaron documentos.');
  const motivo = txt(i.motivo, 255) || (ids.length > 1 ? 'Eliminación masiva' : null);
  const r = await sel<{ id: number; numero_indicacion: string }>(`UPDATE documentos.indicaciones SET deleted_at = now(), deleted_by = :u, motivo_borrado = :m
      WHERE id IN (:ids) AND deleted_at IS NULL RETURNING id::int, numero_indicacion`, { ids, u: q.uid, m: motivo });
  if (!r.length) throw err('No se pudo mover ninguno: ya estaban en la papelera o no existen.');
  for (const x of r) await log(q, 'eliminar', `Documento ${x.numero_indicacion} movido a la papelera`, p, x.id);
  return { ok: true as const, msg: r.length === 1 ? `${r[0]!.numero_indicacion} movido a la papelera.` : `${r.length} documentos movidos a la papelera.`, ids: r.map((x) => x.id) };
}

export async function restaurar(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_restaurar_indicaciones'), 'No tienes permiso para restaurar documentos.');
  const ids = [...new Set((Array.isArray(i.ids) ? i.ids : [i.id]).map(Number).filter((x) => x > 0))].slice(0, 200);
  const r = await devolverIndicaciones(q, ids, p);
  if (!r.length) throw err('No se puede restaurar: ya no está en la papelera o su consulta se descartó.', 409, 'sin_consulta');
  return { ok: true as const, msg: r.length === 1 ? `${r[0]!.numero_indicacion} restaurado.` : `${r.length} documentos restaurados.` };
}
/** Sin revisar permisos: los revisa quien llama (esta papelera o la general, pap-2). */
export async function devolverIndicaciones(q: Quien, ids: number[], p: Peticion) {
  const r = await sel<{ id: number; numero_indicacion: string }>(`UPDATE documentos.indicaciones SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL, archivado_en = NULL
      WHERE id IN (:ids) AND deleted_at IS NOT NULL
    AND (consulta_id IS NULL OR EXISTS (SELECT 1 FROM clinico.hc_consultas k WHERE k.id = consulta_id AND k.deleted_at IS NULL)) RETURNING id::int, numero_indicacion`, { ids: ids.length ? ids : [0] });
  for (const x of r) await log(q, 'restaurar', `Documento ${x.numero_indicacion} restaurado de la papelera`, p, x.id);
  return r;
}

import { CONDICIONES_FAMILIARES, CONDICIONES_PERSONALES, ESTADOS_CIVILES, HABITOS, SEVERIDADES, TIPOS_ALERGIA } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno, type Cliente } from '@/lib/pg';
import { volverDeLaPapelera } from '@/lib/borrado';
import type { Peticion } from '../acceso/registro';
import { exigir, log, puede, siguienteExpediente, tiposSangre, type Quien } from './comun';
import { hcPorId, pacientePorId } from './expediente';
import { bool, fecha, hoyRd, noAplica, numero, txt, viaNorm } from './util';

/** Escrituras del expediente: crear, datos generales, antecedentes, alergias, vacunas, medicación y «no aplica». */
type In = Record<string, unknown>;
const V = 'deleted_at IS NULL';
const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
const editar = (q: Quien) => exigir(puede(q, 'puede_editar_historia_clinica'));

export async function hcOError(id: unknown) {
  const hc = await hcPorId(Number(id) || 0);
  if (!hc) throw err('Expediente no encontrado.', 404, 'no_encontrado');
  return hc;
}
/** Al registrar algo en una sección marcada «no aplica», deja de estarlo. */
export async function quitarNoAplica(hc: Record<string, unknown>, sec: string, c?: Cliente) {
  const na = noAplica(hc.secciones_no_aplica);
  if (!na.includes(sec)) return;
  const resto = na.filter((x) => x !== sec);
  await ej('UPDATE clinico.historias_clinicas SET secciones_no_aplica = :na::jsonb WHERE id = :id', { na: resto.length ? JSON.stringify(resto) : null, id: hc.id }, c);
}
/** Lo mismo cuando solo se tiene el número de la historia (al devolver una alergia o una vacuna de la papelera). */
export async function yaAplica(hid: number, sec: string, c?: Cliente) {
  const hc = await uno('SELECT id, secciones_no_aplica FROM clinico.historias_clinicas WHERE id = :hid', { hid }, c);
  if (hc) await quitarNoAplica(hc, sec, c);
}
export const tocar = (hid: number, uid: number, c?: Cliente) =>
  ej('UPDATE clinico.historias_clinicas SET actualizado_por = :uid, actualizado_en = now() WHERE id = :hid', { uid, hid }, c);

async function generales(i: In) {
  const sangre = await tiposSangre();
  const ec = String(i.estado_civil ?? '');
  return {
    tipo_sangre: sangre.includes(String(i.tipo_sangre ?? '')) ? String(i.tipo_sangre) : 'Desconocido', estado_civil: ESTADOS_CIVILES[ec] ? ec : null,
    ocupacion: txt(i.ocupacion, 100), seguro_medico: txt(i.seguro_medico, 100), numero_poliza: txt(i.numero_poliza, 60),
    contacto_nombre: txt(i.contacto_nombre, 120), contacto_telefono: txt(i.contacto_telefono, 30), contacto_parentesco: txt(i.contacto_parentesco, 40),
  };
}

export async function crearHc(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_crear_historia_clinica'));
  const pid = Number(i.paciente_id) || 0;
  if (!pid || !(await pacientePorId(pid))) throw err('Paciente no encontrado.', 404, 'no_encontrado');
  const g = await generales(i);
  const r = await tx(async (c) => {
    // Un candado por paciente y otro para la numeración: dos clics o dos usuarios no crean dos expedientes ni repiten número
    await c.query('SELECT pg_advisory_xact_lock(4101, $1::int)', [pid]);
    const ya = await uno<{ id: number; numero_expediente: string }>(`SELECT id, numero_expediente FROM clinico.historias_clinicas WHERE paciente_id = :pid AND ${V} ORDER BY id LIMIT 1`, { pid }, c);
    if (ya) return { id: Number(ya.id), numero: ya.numero_expediente, existia: true };
    await c.query('SELECT pg_advisory_xact_lock(4102, 0)');
    const numeroExp = await siguienteExpediente(c);
    const fila = await uno<{ id: number }>(
      `INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente, tipo_sangre, estado_civil, ocupacion, seguro_medico, numero_poliza,
              contacto_nombre, contacto_telefono, contacto_parentesco, medico_ref_id, creado_por)
       VALUES (:pid, :num, :tipo_sangre, :estado_civil, :ocupacion, :seguro_medico, :numero_poliza, :contacto_nombre, :contacto_telefono, :contacto_parentesco, :mr, :uid) RETURNING id`,
      { pid, num: numeroExp, ...g, mr: Number(i.medico_ref_id) || q.med?.id || null, uid: q.uid }, c);
    return { id: Number(fila!.id), numero: numeroExp, existia: false };
  });
  if (!r.existia) await log(q, 'crear', `Historia clínica ${r.numero} · paciente id=${pid}`, p, r.id);
  return { ok: true as const, ...r, msg: r.existia ? 'El paciente ya tenía historia clínica.' : `Historia clínica ${r.numero} creada.` };
}

export async function guardarGenerales(q: Quien, i: In, p: Peticion) {
  editar(q);
  const hc = await hcOError(i.hc_id);
  await ej(`UPDATE clinico.historias_clinicas SET tipo_sangre = :tipo_sangre, estado_civil = :estado_civil, ocupacion = :ocupacion, nivel_educativo = :ne,
              religion = :rel, seguro_medico = :seguro_medico, numero_poliza = :numero_poliza, observaciones = :obs, contacto_nombre = :contacto_nombre,
              contacto_telefono = :contacto_telefono, contacto_parentesco = :contacto_parentesco, acompanante = :aco, medico_ref_id = :mr,
              actualizado_por = :uid, actualizado_en = now() WHERE id = :id`,
    { ...(await generales(i)), ne: txt(i.nivel_educativo, 60), rel: txt(i.religion, 60), obs: txt(i.observaciones, 5000), aco: txt(i.acompanante, 150),
      mr: Number(i.medico_ref_id) || null, uid: q.uid, id: hc.id });
  await log(q, 'editar', `Datos generales · ${hc.numero_expediente}`, p, Number(hc.id));
  return { ok: true as const, msg: 'Datos generales guardados.' };
}

/** Inserta o actualiza la fila (viva) de una tabla 1:1 con la historia. */
async function upsert(c: Cliente, tabla: string, hid: number, v: Record<string, unknown>) {
  const cols = Object.keys(v);
  const ex = await uno<{ id: number }>(`SELECT id FROM clinico.${tabla} WHERE historia_clinica_id = :hid AND ${V} ORDER BY id LIMIT 1`, { hid }, c);
  if (ex) await ej(`UPDATE clinico.${tabla} SET ${cols.map((k) => `${k} = :${k}`).join(', ')}, actualizado_en = now() WHERE id = :xid`, { ...v, xid: ex.id }, c);
  else await ej(`INSERT INTO clinico.${tabla} (historia_clinica_id, ${cols.join(', ')}) VALUES (:hid, ${cols.map((k) => `:${k}`).join(', ')})`, { ...v, hid }, c);
}

export async function guardarAntecedentes(q: Quien, i: In, p: Peticion) {
  editar(q);
  const hc = await hcOError(i.hc_id);
  const hid = Number(hc.id);
  const ap = (i.personales && typeof i.personales === 'object' ? i.personales : {}) as In;
  const af = (i.familiares && typeof i.familiares === 'object' ? i.familiares : {}) as In;
  const vp: Record<string, unknown> = {};
  for (const k of [...Object.keys(CONDICIONES_PERSONALES), ...Object.keys(HABITOS)]) vp[k] = bool(ap[k]);
  for (const k of ['otras_enfermedades', 'cirugias_previas', 'habitos_detalle', 'hospitalizaciones']) vp[k] = txt(ap[k], 5000);
  for (const k of ['traumaticos', 'transfusiones']) vp[k] = txt(ap[k], 3000);
  for (const k of ['num_embarazos', 'num_partos', 'num_cesareas', 'num_abortos']) {
    const n = numero(ap[k]);
    vp[k] = n === null ? null : Math.max(0, Math.min(30, n));
  }
  vp.fecha_ultima_regla = fecha(ap.fecha_ultima_regla);
  vp.metodo_anticonceptivo = txt(ap.metodo_anticonceptivo, 80);
  const vf: Record<string, unknown> = {};
  for (const k of Object.keys(CONDICIONES_FAMILIARES)) vf[k] = bool(af[k]);
  vf.otras = txt(af.otras, 3000);
  const par: Record<string, string> = {};
  for (const [k, v] of Object.entries((af.parentescos && typeof af.parentescos === 'object' ? af.parentescos : {}) as In)) {
    const t = txt(v, 80);
    if (CONDICIONES_FAMILIARES[k] && t) par[k] = t;
  }
  vf.parentescos = Object.keys(par).length ? JSON.stringify(par) : null;
  await tx(async (c) => {
    await upsert(c, 'hc_antecedentes_personales', hid, vp);
    await upsert(c, 'hc_antecedentes_familiares', hid, vf);
    await tocar(hid, q.uid, c);
  });
  await log(q, 'editar', `Antecedentes · ${hc.numero_expediente}`, p, hid);
  return { ok: true as const, msg: 'Antecedentes guardados.' };
}

const ALERGIA = ['tipo', 'agente', 'reaccion', 'severidad', 'confirmada', 'fecha_deteccion', 'notas'] as const;
export async function alergiaGuardar(q: Quien, i: In, p: Peticion) {
  editar(q);
  const hc = await hcOError(i.hc_id);
  const agente = txt(i.agente, 150);
  if (!agente) throw err('Indica a qué es alérgico el paciente.');
  const sev = SEVERIDADES[String(i.severidad)] ? String(i.severidad) : 'leve';
  const v = { tipo: TIPOS_ALERGIA[String(i.tipo)] ? String(i.tipo) : 'medicamento', agente, reaccion: txt(i.reaccion, 200) ?? 'No especificada', severidad: sev,
    confirmada: i.confirmada === undefined ? true : bool(i.confirmada), fecha_deteccion: fecha(i.fecha_deteccion), notas: txt(i.notas, 2000) };
  let id = Number(i.id) || 0;
  if (id) {
    const n = await ej(`UPDATE clinico.hc_alergias SET ${ALERGIA.map((k) => `${k} = :${k}`).join(', ')} WHERE id = :id AND historia_clinica_id = :hid AND ${V}`, { ...v, id, hid: hc.id });
    if (!n) throw err('Alergia no encontrada.', 404, 'no_encontrado');
  } else {
    const dup = await uno(`SELECT id FROM clinico.hc_alergias WHERE historia_clinica_id = :hid AND ${V} AND lower(agente) = lower(:a)`, { hid: hc.id, a: agente });
    if (dup) throw err(`«${agente}» ya está registrada como alergia de este paciente.`);
    id = Number((await uno<{ id: number }>(`INSERT INTO clinico.hc_alergias (historia_clinica_id, ${ALERGIA.join(', ')}) VALUES (:hid, ${ALERGIA.map((k) => `:${k}`).join(', ')}) RETURNING id`,
      { ...v, hid: hc.id }))!.id);
    await quitarNoAplica(hc, 'alergias');
  }
  await tocar(Number(hc.id), q.uid);
  await log(q, 'alergia', `Alergia «${agente}» (${sev}) · ${hc.numero_expediente}`, p, Number(hc.id));
  return { ok: true as const, id, msg: 'Alergia guardada.' };
}

/** Quitar (alergia / vacuna) es borrado lógico: «Deshacer» la devuelve tal cual. */
const TABLAS = { alergia: ['hc_alergias', 'agente', 'Alergia'], vacuna: ['hc_vacunas', 'nombre_vacuna', 'Vacuna'] } as const;
export async function quitar(q: Quien, que: keyof typeof TABLAS, i: In, p: Peticion, restaurar = false) {
  editar(q);
  const [tabla, campo, rot] = TABLAS[que];
  const a = await uno<Record<string, unknown>>(`SELECT x.id, x.historia_clinica_id, x.${campo} AS nombre, hc.numero_expediente FROM clinico.${tabla} x
      JOIN clinico.historias_clinicas hc ON hc.id = x.historia_clinica_id WHERE x.id = :id AND x.deleted_at IS ${restaurar ? 'NOT ' : ''}NULL`, { id: Number(i.id) || 0 });
  if (!a) throw err(`${rot} no encontrada.`, 404, 'no_encontrado');
  if (restaurar) {
    await volverDeLaPapelera(`clinico.${tabla}`, Number(a.id));
    await yaAplica(Number(a.historia_clinica_id), `${que}s`);
  } else await ej(`UPDATE clinico.${tabla} SET deleted_at = now(), deleted_by = :uid, motivo_borrado = 'Quitada del expediente' WHERE id = :id`, { id: a.id, uid: q.uid });
  await tocar(Number(a.historia_clinica_id), q.uid);
  await log(q, `${que}_${restaurar ? 'restaurar' : 'eliminar'}`, `${rot} «${a.nombre}» ${restaurar ? 'devuelta' : 'quitada'} · ${a.numero_expediente}`, p, Number(a.historia_clinica_id));
  return { ok: true as const, id: Number(a.id), msg: `${rot} ${restaurar ? 'devuelta' : 'quitada'}.` };
}

const VACUNA = ['nombre_vacuna', 'dosis', 'fecha_aplicacion', 'proximo_refuerzo', 'lote', 'administrada_en', 'notas'] as const;
export async function vacunaGuardar(q: Quien, i: In, p: Peticion) {
  editar(q);
  const hc = await hcOError(i.hc_id);
  const nombre = txt(i.nombre_vacuna, 100);
  const fa = fecha(i.fecha_aplicacion);
  if (!nombre || !fa) throw err('La vacuna necesita nombre y fecha de aplicación.');
  if (fa > hoyRd()) throw err('La fecha de aplicación no puede estar en el futuro.');
  const ref = fecha(i.proximo_refuerzo);
  if (ref && ref <= fa) throw err('El próximo refuerzo debe ser después de la aplicación.');
  const v = { nombre_vacuna: nombre, dosis: txt(i.dosis, 30), fecha_aplicacion: fa, proximo_refuerzo: ref, lote: txt(i.lote, 60), administrada_en: txt(i.administrada_en, 120), notas: txt(i.notas, 2000) };
  let id = Number(i.id) || 0;
  if (id) {
    if (!(await ej(`UPDATE clinico.hc_vacunas SET ${VACUNA.map((k) => `${k} = :${k}`).join(', ')} WHERE id = :id AND historia_clinica_id = :hid AND ${V}`, { ...v, id, hid: hc.id })))
      throw err('Vacuna no encontrada.', 404, 'no_encontrado');
  } else {
    id = Number((await uno<{ id: number }>(`INSERT INTO clinico.hc_vacunas (historia_clinica_id, ${VACUNA.join(', ')}) VALUES (:hid, ${VACUNA.map((k) => `:${k}`).join(', ')}) RETURNING id`,
      { ...v, hid: hc.id }))!.id);
    await quitarNoAplica(hc, 'vacunas');
  }
  await tocar(Number(hc.id), q.uid);
  await log(q, 'vacuna', `Vacuna «${nombre}» · ${hc.numero_expediente}`, p, Number(hc.id));
  return { ok: true as const, id, msg: 'Vacuna registrada.' };
}

export async function tratamientoGuardar(q: Quien, i: In, p: Peticion) {
  editar(q);
  const hc = await hcOError(i.hc_id);
  const medi = txt(i.medicamento, 150);
  if (!medi) throw err('Escribe el medicamento.');
  const ini = fecha(i.fecha_inicio) ?? hoyRd();
  const fin = fecha(i.fecha_fin);
  if (fin && fin < ini) throw err('La fecha de fin no puede ser antes del inicio.');
  const v = { medicamento: medi, principio_activo: txt(i.principio_activo, 120), dosis: txt(i.dosis, 60) ?? 'Según indicación', via: viaNorm(i.via ?? 'oral'),
    frecuencia: txt(i.frecuencia, 60) ?? 'Según indicación', duracion: txt(i.duracion, 60), fecha_inicio: ini, fecha_fin: fin, indicaciones: txt(i.indicaciones, 2000),
    medicamento_id: Number(i.medicamento_id) || null };
  const cols = Object.keys(v);
  let id = Number(i.id) || 0;
  if (id) {
    if (!(await ej(`UPDATE clinico.hc_tratamientos SET ${cols.map((k) => `${k} = :${k}`).join(', ')} WHERE id = :id AND historia_clinica_id = :hid AND ${V}`, { ...v, id, hid: hc.id })))
      throw err('Tratamiento no encontrado.', 404, 'no_encontrado');
  } else {
    id = Number((await uno<{ id: number }>(`INSERT INTO clinico.hc_tratamientos (historia_clinica_id, ${cols.join(', ')}, prescrito_por, activo)
        VALUES (:hid, ${cols.map((k) => `:${k}`).join(', ')}, :pp, true) RETURNING id`, { ...v, hid: hc.id, pp: q.uid }))!.id);
    await quitarNoAplica(hc, 'tratamientos');
  }
  await tocar(Number(hc.id), q.uid);
  await log(q, 'tratamiento', `Medicación «${medi}» · ${hc.numero_expediente}`, p, Number(hc.id));
  return { ok: true as const, id, msg: 'Medicación guardada.' };
}

export async function tratamientoEstado(q: Quien, i: In, p: Peticion) {
  editar(q);
  const t = await uno<Record<string, unknown>>(`SELECT id, historia_clinica_id, medicamento FROM clinico.hc_tratamientos WHERE id = :id AND ${V}`, { id: Number(i.id) || 0 });
  if (!t) throw err('Tratamiento no encontrado.', 404, 'no_encontrado');
  const activo = bool(i.activo);
  await ej(`UPDATE clinico.hc_tratamientos SET activo = :a, fecha_fin = CASE WHEN :a THEN NULL ELSE current_date END,
              finalizado_en = CASE WHEN :a THEN NULL ELSE now() END, motivo_fin = :m, reemplazado_en_consulta = NULL WHERE id = :id`, { a: activo, m: activo ? null : txt(i.motivo, 150), id: t.id });
  await tocar(Number(t.historia_clinica_id), q.uid);
  await log(q, 'tratamiento_estado', `${activo ? 'Reactivado' : 'Finalizado'} «${t.medicamento}»`, p, Number(t.historia_clinica_id));
  return { ok: true as const, msg: activo ? 'Tratamiento reactivado.' : 'Tratamiento finalizado.' };
}

export async function marcarNoAplica(q: Quien, i: In, p: Peticion) {
  editar(q);
  const hc = await hcOError(i.hc_id);
  const sec = String(i.seccion ?? '');
  if (!['alergias', 'vacunas', 'tratamientos'].includes(sec)) throw err('Sección no válida.');
  let na = noAplica(hc.secciones_no_aplica);
  na = bool(i.valor) ? [...new Set([...na, sec])] : na.filter((x) => x !== sec);
  await ej('UPDATE clinico.historias_clinicas SET secciones_no_aplica = :na::jsonb WHERE id = :id', { na: na.length ? JSON.stringify(na) : null, id: hc.id });
  await log(q, 'no_aplica', `${bool(i.valor) ? 'Marcado' : 'Desmarcado'} «no aplica» en ${sec} · ${hc.numero_expediente}`, p, Number(hc.id));
  return { ok: true as const, no_aplica: na };
}

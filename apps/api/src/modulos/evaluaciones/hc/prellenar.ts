import { ej, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { siguienteExpediente } from '../../historia/comun';
import { log, s, type Quien } from '../comun';
import { motivoLeer } from '../valores';
import { consulta, extraDe, familiares, medicamentos, personales, vacunas } from './datos';

/**
 * Evaluación firmada → historia clínica (evaluacion-4; el CRM no lo hacía). Si el paciente no tiene expediente, se crea.
 * Se copian antecedentes, alergias, vacunas y medicación **solo donde la historia no tiene dato** (nunca pisa lo que el
 * médico escribió) y se agrega una consulta «Chequeo preventivo» cerrada que resume la evaluación con sus signos
 * vitales, diagnósticos y aptitud (una sola por evaluación: si se reabre y se vuelve a firmar no se repite).
 * Todo lleva la marca «desde la evaluación EVAL-…». Nunca rompe la firma: si algo falla, se anota y sigue.
 */
type Fila = Record<string, unknown>;
const V = 'deleted_at IS NULL';
const vacio = (v: unknown) => v == null || (typeof v === 'string' && !v.trim());

/** Inserta la fila 1:1 o completa solo sus columnas vacías. Devuelve cuántos datos pasó. */
async function completar(c: Cliente, tabla: string, hid: number, v: Fila): Promise<number> {
  const datos = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== ''));
  const ks = Object.keys(datos);
  if (!ks.length) return 0;
  const ex = await uno<Fila>(`SELECT * FROM clinico.${tabla} WHERE historia_clinica_id = :hid AND ${V} ORDER BY id LIMIT 1 FOR UPDATE`, { hid }, c);
  if (!ex) {
    await ej(`INSERT INTO clinico.${tabla} (historia_clinica_id, ${ks.join(', ')}, actualizado_en) VALUES (:hid, ${ks.map((k) => `:${k}`).join(', ')}, now())`, { ...datos, hid }, c);
    return ks.length;
  }
  const libres = ks.filter((k) => vacio(ex[k]));
  if (libres.length) await ej(`UPDATE clinico.${tabla} SET ${libres.map((k) => `${k} = :${k}`).join(', ')}, actualizado_en = now() WHERE id = :xid`, { ...datos, xid: ex.id }, c);
  return libres.length;
}

export interface ResultadoHc { numero: string; nueva: boolean; datos: number; alergias: number; vacunas: number; medicamentos: number; consulta: boolean }

export async function prellenarHistoria(q: Quien, evalId: number, p: Peticion): Promise<ResultadoHc | null> {
  try {
    const e = await uno<Fila>(`SELECT *, to_char(coalesce(firmado_en, now()) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS firmado_txt
      FROM clinico.evaluaciones WHERE id = :id AND estado = 'finalizado' AND ${V}`, { id: evalId });
    if (!e?.paciente_id) return null;
    const pid = Number(e.paciente_id), codigo = s(e.codigo), marca = `Desde la evaluación ${codigo}`, ex = extraDe(e);
    const r = await tx(async (c) => {
      // El expediente del paciente (o uno nuevo), con los mismos candados que «Crear historia clínica»
      await c.query('SELECT pg_advisory_xact_lock(4101, $1::int)', [pid]);
      let hc = await uno<{ id: number; numero_expediente: string }>(`SELECT id::int, numero_expediente FROM clinico.historias_clinicas WHERE paciente_id = :pid AND ${V} ORDER BY id LIMIT 1`, { pid }, c);
      const nueva = !hc;
      if (!hc) {
        await c.query('SELECT pg_advisory_xact_lock(4102, 0)');
        const num = await siguienteExpediente(c);
        hc = (await uno<{ id: number; numero_expediente: string }>(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente, tipo_sangre, medico_ref_id, observaciones, creado_por, creado_en)
          VALUES (:pid, :num, 'Desconocido', :med, :obs, :u, now()) RETURNING id::int, numero_expediente`, { pid, num, med: e.medico_firma_id ?? null, obs: `Expediente creado al firmar la evaluación ${codigo}.`, u: q.uid }, c))!;
      }
      const hid = Number(hc.id);
      let datos = await completar(c, 'hc_antecedentes_personales', hid, personales(e, ex));
      datos += await completar(c, 'hc_antecedentes_familiares', hid, familiares(e));

      // Alergias: las que el expediente no tiene ya (por agente, sin mayúsculas ni tildes)
      let alergias = 0;
      for (const a of ex.alergias.lista) {
        const ya = await uno(`SELECT 1 FROM clinico.hc_alergias WHERE historia_clinica_id = :hid AND ${V} AND sistema.sin_tildes(agente) = sistema.sin_tildes(:ag)`, { hid, ag: a.agente }, c);
        if (ya || !a.agente) continue;
        await ej(`INSERT INTO clinico.hc_alergias (historia_clinica_id, tipo, agente, reaccion, severidad, confirmada, fecha_deteccion, notas, creado_en)
          VALUES (:hid, :tipo, :ag, :re, :sev, false, :f::date, :notas, now())`, { hid, tipo: a.tipo, ag: a.agente, re: a.reaccion || null, sev: a.severidad || null, f: s(e.firmado_txt).slice(0, 10), notas: marca }, c);
        alergias++;
      }
      // Vacunas referidas (sin fecha): las que no estén ya registradas
      let vac = 0;
      for (const [nom, clave] of vacunas(e)) {
        if (await uno(`SELECT 1 FROM clinico.hc_vacunas WHERE historia_clinica_id = :hid AND ${V} AND sistema.sin_tildes(nombre_vacuna) LIKE :k`, { hid, k: `%${clave.normalize('NFD').replace(/[̀-ͯ]/g, '')}%` }, c)) continue;
        await ej(`INSERT INTO clinico.hc_vacunas (historia_clinica_id, nombre_vacuna, notas, creado_en) VALUES (:hid, :nom, :notas, now())`, { hid, nom, notas: `${marca} (referida por el paciente, sin fecha).` }, c);
        vac++;
      }
      // Medicación actual: solo si el expediente no tiene tratamientos activos
      let meds = 0;
      const lista = medicamentos(e);
      if (lista.length && !(await uno(`SELECT 1 FROM clinico.hc_tratamientos WHERE historia_clinica_id = :hid AND ${V} AND coalesce(activo, true)`, { hid }, c))) {
        for (const m of lista) {
          await ej(`INSERT INTO clinico.hc_tratamientos (historia_clinica_id, medicamento, activo, indicaciones, creado_en) VALUES (:hid, :m, true, :ind, now())`, { hid, m, ind: `${marca}: medicación que refiere el paciente.` }, c);
          meds++;
        }
      }
      // La consulta que resume la evaluación (una por evaluación) con sus signos vitales
      let cons = false;
      if (!(await uno(`SELECT 1 FROM clinico.hc_consultas WHERE evaluacion_id = :ev AND ${V}`, { ev: evalId }, c))) {
        const { signos, ...k } = consulta(e, ex, motivoLeer(e));
        const cid = Number((await uno<{ id: number }>(`INSERT INTO clinico.hc_consultas (historia_clinica_id, cita_id, evaluacion_id, tipo_consulta, estado, motivo_consulta, examen_fisico,
            diagnostico_cie10, diagnostico_nombre, diagnosticos_otros, tipo_diagnostico, plan_tratamiento, indicaciones, medico_id, fecha_consulta, creado_por, creado_en, cerrada_en, cerrada_por)
          VALUES (:hid, :cita, :ev, 'preventiva', 'cerrada', :motivo_consulta, :examen_fisico, :diagnostico_cie10, :diagnostico_nombre, :diagnosticos_otros::jsonb, :tipo_diagnostico,
            :plan_tratamiento, :indicaciones, :med, :f::timestamp, :u, now(), now(), :u) RETURNING id::int`,
        { ...k, hid, cita: e.cita_id ?? null, ev: evalId, med: e.medico_firma_id ?? null, f: s(e.firmado_txt), u: q.uid }, c))!.id);
        const sv = Object.entries(signos).filter(([, x]) => x !== null);
        if (sv.length) await ej(`INSERT INTO clinico.hc_signos_vitales (consulta_id, ${sv.map(([c2]) => c2).join(', ')}, tomados_en) VALUES (:cid, ${sv.map(([c2]) => `:${c2}`).join(', ')}, :f::timestamp)`,
          { ...Object.fromEntries(sv), cid, f: s(e.firmado_txt) }, c);
        cons = true;
      }
      await ej('UPDATE clinico.historias_clinicas SET actualizado_por = :u, actualizado_en = now() WHERE id = :hid', { u: q.uid, hid }, c);
      await ej('UPDATE clinico.evaluaciones SET hc_prellenada_en = now() WHERE id = :id', { id: evalId }, c);
      return { numero: hc.numero_expediente, nueva, datos, alergias, vacunas: vac, medicamentos: meds, consulta: cons };
    });
    await log(q, 'evaluacion_a_historia', `Evaluación ${codigo} → historia clínica ${r.numero}${r.nueva ? ' (nueva)' : ''}: ${r.datos} antecedente(s), ${r.alergias} alergia(s), ${r.vacunas} vacuna(s), ${r.medicamentos} medicamento(s)${r.consulta ? ' y la consulta de chequeo' : ''}`, p, evalId);
    return r;
  } catch (x) {
    console.error('[evaluacion] no se pudo prellenar la historia clínica', evalId, x instanceof Error ? x.message : x);
    return null;
  }
}

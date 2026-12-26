import type { AlergiaHc, ExpedienteHc, SerieSigno, TratamientoHc, VacunaHc } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { esAdmin, medicoPorId, puede, puedeConsultar, type Quien } from './comun';
import { SQL_CONS, consultaDe } from './consultas';
import { documentosPaciente } from './documentos';
import { cronicas } from './lista';
import { edadN, edadTxt, fechaSql, json, noAplica } from './util';

/**
 * Expediente completo (accion=expediente): historia, paciente, antecedentes, alergias, vacunas, medicación, consultas, lista
 * de problemas (diagnósticos de las consultas cerradas con su frecuencia) y los documentos del paciente en otros módulos.
 */
const V = 'deleted_at IS NULL';
const SIN_META = ['deleted_at', 'deleted_by', 'motivo_borrado', 'legacy_refs', 'legacy_id', 'papelera_datos'];
const limpio = (r: Record<string, unknown> | null | undefined) => {
  if (!r) return null;
  const o = { ...r };
  for (const k of SIN_META) delete o[k];
  return o;
};

export async function hcPorId(id: number, pid = 0) {
  if (id) return uno<Record<string, unknown>>(`SELECT *, ${fechaSql('creado_en')} AS creada_txt FROM clinico.historias_clinicas WHERE id = :id AND ${V}`, { id });
  if (pid) return uno<Record<string, unknown>>(`SELECT *, ${fechaSql('creado_en')} AS creada_txt FROM clinico.historias_clinicas WHERE paciente_id = :pid AND ${V} ORDER BY id LIMIT 1`, { pid });
  return null;
}
export const pacientePorId = (pid: number) =>
  uno<Record<string, unknown>>(`SELECT id, codigo, nombre, apellido, sexo, cedula, pasaporte, fecha_nacimiento, nacionalidad, telefono, telefono2, email,
                                       direccion, foto, notas, activo, empresa_id FROM clinico.pacientes WHERE id = :pid AND ${V}`, { pid });

export async function expediente(q: Quien, id: number, pid: number): Promise<ExpedienteHc> {
  const hc = await hcPorId(id, pid);
  if (!hc) {
    const pac = pid ? await pacientePorId(pid) : null;
    throw new HttpError(404, pac ? 'Este paciente todavía no tiene historia clínica.' : 'Expediente no encontrado.', pac ? 'sin_hc' : 'no_encontrado');
  }
  const hid = Number(hc.id);
  const pac = (await pacientePorId(Number(hc.paciente_id))) ?? { id: Number(hc.paciente_id), nombre: 'Paciente', apellido: 'no disponible' };
  const [ap, af, alergias, vacunas, tratos, cons, docs, medRef, serie] = await Promise.all([
    uno<Record<string, unknown>>(`SELECT *, ${fechaSql('actualizado_en')} AS updated_at FROM clinico.hc_antecedentes_personales WHERE historia_clinica_id = :hid AND ${V} ORDER BY id LIMIT 1`, { hid }),
    uno<Record<string, unknown>>(`SELECT * FROM clinico.hc_antecedentes_familiares WHERE historia_clinica_id = :hid AND ${V} ORDER BY id LIMIT 1`, { hid }),
    sel<AlergiaHc>(`SELECT id, tipo, agente, reaccion, severidad, confirmada, fecha_deteccion, notas FROM clinico.hc_alergias WHERE historia_clinica_id = :hid AND ${V}
                     ORDER BY array_position(ARRAY['anafilaxia','severa','moderada','leve'], severidad), agente`, { hid }),
    sel<VacunaHc>(`SELECT id, nombre_vacuna, dosis, fecha_aplicacion, proximo_refuerzo, lote, administrada_en, notas FROM clinico.hc_vacunas
                    WHERE historia_clinica_id = :hid AND ${V} ORDER BY fecha_aplicacion DESC, id DESC`, { hid }),
    sel<Record<string, unknown>>(`SELECT t.id, t.consulta_id, t.medicamento_id, t.medicamento, t.principio_activo, t.dosis, t.via, t.frecuencia, t.duracion,
                                         t.indicaciones, t.activo, t.fecha_inicio, t.fecha_fin, t.motivo_fin, ${fechaSql('c.fecha_consulta')} AS c_fecha, c.diagnostico_nombre AS c_dx
                                    FROM clinico.hc_tratamientos t LEFT JOIN clinico.hc_consultas c ON c.id = t.consulta_id
                                   WHERE t.historia_clinica_id = :hid AND t.${V} ORDER BY t.activo DESC, t.fecha_inicio DESC NULLS LAST, t.id DESC`, { hid }),
    sel<Record<string, unknown>>(`${SQL_CONS} WHERE c.historia_clinica_id = :hid AND c.${V} ORDER BY c.fecha_consulta DESC, c.id DESC`, { hid }),
    documentosPaciente(Number(hc.paciente_id)),
    medicoPorId(Number(hc.medico_ref_id ?? 0)),
    // fcu-5: la tendencia junta todas las tomas firmadas (consultas, notas, evaluaciones y certificados), las 40 últimas
    sel<Record<string, unknown>>(`SELECT origen, to_char(fecha, 'YYYY-MM-DD HH24:MI') AS f, presion_sistolica AS ps, presion_diastolica AS pd, peso FROM clinico.v_signos_vitales
      WHERE paciente_id = :pid AND firmado AND coalesce(presion_sistolica, presion_diastolica, peso) IS NOT NULL ORDER BY fecha DESC LIMIT 40`, { pid: Number(hc.paciente_id) }),
  ]);
  const consultas = cons.map((c) => consultaDe(c, q));
  const prob = new Map<string, ExpedienteHc['problemas'][number]>();
  for (const c of consultas) {
    if (c.estado !== 'cerrada' || !String(c.diagnostico_nombre ?? '').trim()) continue;
    const k = `${c.diagnostico_cie10 ?? ''}|${c.diagnostico_nombre}`.trim().toLowerCase();
    const p = prob.get(k) ?? { cie10: c.diagnostico_cie10, nombre: String(c.diagnostico_nombre), veces: 0, primera: c.fecha_consulta, ultima: c.fecha_consulta, tipo: c.tipo_diagnostico };
    p.veces++;
    p.primera = c.fecha_consulta;
    prob.set(k, p);
  }
  const fam = limpio(af);
  if (fam) fam.parentescos = json<Record<string, string>>(fam.parentescos, {});
  const ant = limpio(ap);
  return {
    hc: {
      id: hid, paciente_id: Number(hc.paciente_id), numero_expediente: String(hc.numero_expediente ?? ''), tipo_sangre: (hc.tipo_sangre as string) ?? null,
      estado_civil: (hc.estado_civil as string) ?? null, ocupacion: (hc.ocupacion as string) ?? null, nivel_educativo: (hc.nivel_educativo as string) ?? null,
      religion: (hc.religion as string) ?? null, seguro_medico: (hc.seguro_medico as string) ?? null, numero_poliza: (hc.numero_poliza as string) ?? null,
      observaciones: (hc.observaciones as string) ?? null, contacto_nombre: (hc.contacto_nombre as string) ?? null, contacto_telefono: (hc.contacto_telefono as string) ?? null,
      contacto_parentesco: (hc.contacto_parentesco as string) ?? null, acompanante: (hc.acompanante as string) ?? null,
      medico_ref_id: hc.medico_ref_id ? Number(hc.medico_ref_id) : null, created_at: String(hc.creada_txt ?? ''), no_aplica: noAplica(hc.secciones_no_aplica),
    },
    paciente: {
      id: Number(pac.id), codigo: (pac.codigo as string) ?? null, nombre: String(pac.nombre ?? ''), apellido: String(pac.apellido ?? ''), sexo: (pac.sexo as string) ?? null,
      cedula: (pac.cedula as string) ?? null, pasaporte: (pac.pasaporte as string) ?? null, fecha_nacimiento: (pac.fecha_nacimiento as string) ?? null,
      nacionalidad: (pac.nacionalidad as string) ?? null, telefono: (pac.telefono as string) ?? null, telefono2: (pac.telefono2 as string) ?? null,
      email: (pac.email as string) ?? null, direccion: (pac.direccion as string) ?? null, foto: (pac.foto as string) ?? null,
      edad: edadTxt(pac.fecha_nacimiento as string), edad_n: edadN(pac.fecha_nacimiento as string),
    },
    antecedentes: ant, familiares: fam as ExpedienteHc['familiares'],
    alergias: alergias.map((a) => ({ ...a, id: Number(a.id) })), vacunas: vacunas.map((v) => ({ ...v, id: Number(v.id) })),
    tratamientos: tratos.map((t) => ({ ...t, id: Number(t.id), consulta_id: t.consulta_id ? Number(t.consulta_id) : null,
      medicamento_id: t.medicamento_id ? Number(t.medicamento_id) : null }) as unknown as TratamientoHc),
    serie_signos: serie.reverse().map((r) => ({ fecha: String(r.f), origen: String(r.origen) as SerieSigno['origen'], sistolica: r.ps == null ? null : Number(r.ps),
      diastolica: r.pd == null ? null : Number(r.pd), peso: r.peso == null ? null : Number(r.peso) })),
    consultas, problemas: [...prob.values()], cronicas: cronicas(ap), documentos: docs,
    medico_ref: medRef ? { id: Number(medRef.id), nombre: medRef.nombre, apellido: medRef.apellido, especialidad: medRef.especialidad } : null,
    puede: { editar: puede(q, 'puede_editar_historia_clinica'), consultar: puedeConsultar(q), admin: esAdmin(q) },
  };
}

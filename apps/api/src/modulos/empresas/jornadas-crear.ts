import type { CrearJornada, ResultadoJornada } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { candadoDia, conflicto, revisarHorario } from '../agenda/disponibilidad';
import { codigoNuevo } from '../evaluaciones/guardar';
import type { Quien } from './acceso';
import { pj } from './jornadas';

/**
 * Crear una jornada (empresas-4): un bloque de citas consecutivas en la Agenda para los empleados elegidos, en la clínica o
 * «en sitio», y una evaluación «solicitada» para cada uno. Todo o nada: si el médico ya tiene citas a esas horas (o está
 * fuera de su horario, en la clínica) no se crea nada y se listan los choques, salvo «agendar de todos modos» con el
 * permiso de sobrecupo. La cita va a costo 0: la jornada la paga la empresa (factura consolidada en empresas-6).
 */
const negar = (msg: string) => { throw new HttpError(403, msg, 'sin_permiso'); };
const MOTIVO: Record<string, string> = { pre_empleo: 'motivo_preempleo', periodico: 'motivo_control_periodico' };

/** «08:00» + n minutos → «08:45»; null si pasa de la medianoche. */
function sumar(hora: string, min: number) {
  const [h, m] = hora.split(':').map(Number), t = (h ?? 0) * 60 + (m ?? 0) + min;
  return t >= 24 * 60 ? null : `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

interface Emp { id: number; nombre: string; ape: string; tel: string | null; email: string | null; doc: string | null; cargo: string | null; area: string | null; nac: string | null; sexo: string | null }

async function datosBase(empresa: number, d: CrearJornada, c: Cliente) {
  const emp = await uno<{ nombre: string; direccion: string | null }>(`SELECT coalesce(nullif(nombre_comercial, ''), nombre) AS nombre, direccion
    FROM ocupacional.empresas WHERE id = :e AND deleted_at IS NULL`, { e: empresa }, c);
  if (!emp) throw new HttpError(404, 'La empresa no existe.', 'no_encontrado');
  const item = await uno<{ nombre: string; r: number | null }>('SELECT nombre, recurso_id::int AS r FROM finanzas.items WHERE id = :i AND deleted_at IS NULL', { i: d.item_id }, c);
  if (!item) throw new HttpError(422, 'Ese servicio no existe.', 'validacion');
  const med = await uno<{ u: number | null }>('SELECT usuario_id::int AS u FROM clinico.medicos WHERE id = :m AND activo AND deleted_at IS NULL', { m: d.medico_id }, c);
  if (!med) throw new HttpError(422, 'Ese médico no existe o está inactivo.', 'validacion');
  const tipo = d.tipo_examen ? await uno<{ nombre: string }>('SELECT nombre FROM ocupacional.tipos_examen WHERE clave = :t', { t: d.tipo_examen }, c) : null;
  if (d.tipo_examen && !tipo) throw new HttpError(422, 'Ese tipo de examen no existe.', 'validacion');
  // Solo empleados activos de esta empresa (nadie cita a un paciente ajeno con el id)
  const emps = await sel<Emp>(`SELECT p.id::int, p.nombre, coalesce(p.apellido, '') AS ape, nullif(p.telefono, '') AS tel, nullif(p.email, '') AS email,
      coalesce(nullif(p.cedula, ''), nullif(p.pasaporte, '')) AS doc, coalesce(m.cargo, p.cargo) AS cargo, coalesce(m.area, p.area) AS area,
      to_char(p.fecha_nacimiento, 'YYYY-MM-DD') AS nac, nullif(p.sexo, '') AS sexo
    FROM ocupacional.empleados m JOIN clinico.pacientes p ON p.id = m.paciente_id AND p.deleted_at IS NULL
   WHERE m.empresa_id = :e AND m.estado = 'activo' AND m.deleted_at IS NULL AND p.id = ANY(:ids::bigint[])`, { e: empresa, ids: d.pacientes }, c);
  if (emps.length !== new Set(d.pacientes).size) throw new HttpError(422, 'Algún empleado elegido ya no está activo en esta empresa: recarga la lista.', 'validacion');
  const orden = new Map(d.pacientes.map((p, k) => [p, k]));
  emps.sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0));
  return { emp, item, med, tipo, emps };
}

export async function crearJornada(q: Quien, empresa: number, d: CrearJornada, p: Peticion): Promise<ResultadoJornada> {
  if (!pj(q, 'puede_crear_citas')) negar('Para agendar una jornada necesitas crear citas.');
  if (d.evaluaciones && !pj(q, 'puede_crear_evaluaciones')) negar('Para crear las evaluaciones de la jornada necesitas crear evaluaciones.');
  if (d.forzar && !pj(q, 'puede_agendar_sobrecupo')) negar('No tienes permiso para agendar un sobrecupo (pide «Agendar sobrecupo»).');
  if (d.lugar === 'sitio' && !d.direccion) throw new HttpError(422, 'Escribe la dirección donde se hace la jornada.', 'validacion');
  const r = await tx(async (c) => {
    const inicio = `${d.fecha} ${d.hora}:00`;
    await candadoDia(c, inicio);
    const b = await datosBase(empresa, d, c);
    const turnos = b.emps.map((e, k) => ({ e, hora: sumar(d.hora, Math.floor(k / d.simultaneos) * d.minutos) }));
    if (turnos.some((t) => !t.hora)) throw new HttpError(422, 'La jornada no cabe en el día: empieza más temprano, acorta los turnos o atiende a más a la vez.', 'validacion');
    // Choques con lo que ya está en la Agenda (las citas de esta misma jornada no chocan entre sí)
    if (!d.forzar) {
      const choques: { hora: string; nombre: string; con: string }[] = [];
      for (const t of turnos.filter((_, k) => k % d.simultaneos === 0)) {
        const ch = await conflicto(`${d.fecha} ${t.hora}:00`, d.minutos, [d.medico_id], null, c, b.item.r ? [b.item.r] : []);
        if (ch) choques.push({ hora: t.hora!, nombre: `${t.e.nombre} ${t.e.ape}`.trim(), con: `${ch.recurso ? `${ch.recurso} · ` : ''}${ch.nombre} ${ch.fecha.slice(11)}` });
      }
      const fin = sumar(turnos.at(-1)!.hora!, d.minutos)!;
      const fuera = d.lugar === 'clinica' ? await revisarHorario(inicio, Math.max(d.minutos, minutosEntre(d.hora, fin)), [d.medico_id]) : null;
      if (choques.length || fuera) return { choques, fuera };
    }
    const nombre = d.nombre || `${b.tipo?.nombre ?? 'Jornada'} · ${b.emp.nombre}`;
    const dir = d.lugar === 'sitio' ? d.direccion : null;
    const jid = (await uno<{ id: number }>(`INSERT INTO ocupacional.jornadas (empresa_id, nombre, fecha, hora_inicio, minutos, lugar, direccion, item_id, medico_id, tipo_examen, notas, creado_por)
      VALUES (:e, :n, :f, :h, :min, :l, :dir, :i, :m, :t, :notas, :u) RETURNING id::int`,
    { e: empresa, n: nombre.slice(0, 120), f: d.fecha, h: d.hora, min: d.minutos, l: d.lugar, dir, i: d.item_id, m: d.medico_id, t: d.tipo_examen || null, notas: d.notas || null, u: q.uid }, c))!.id;
    const nota = `Jornada «${nombre}»${d.lugar === 'sitio' ? ` en ${dir}` : ''}. La paga la empresa.`.slice(0, 1000);
    let evals = 0;
    for (const [k, { e, hora }] of turnos.entries()) {
      const cid = (await uno<{ id: number }>(`INSERT INTO agenda.citas (nombre, paciente_nombre, paciente_apellido, email, telefono, fecha, notas, estudio, item_id,
          costo_original, descuento_tipo, descuento_valor, costo_final, cedula_pasaporte, medico_id, direccion, paciente_id, fecha_nacimiento, sexo, cobertura,
          estado, origen, ip_address, fecha_registro, canal, creado_por)
        VALUES (:nom, :pn, :pa, :email, :tel, :f, :nota, :est, :i, 0, 'ninguno', 0, 0, :doc, :m, :dir, :pid, :nac::date, :sexo, 0, 'confirmada', 'jornada', :ip, now(), 'jornada', :u) RETURNING id::int`,
      { nom: `${e.nombre} ${e.ape}`.trim(), pn: e.nombre, pa: e.ape, email: e.email, tel: e.tel, f: `${d.fecha} ${hora}:00`, nota, est: b.item.nombre, i: d.item_id,
        doc: e.doc, m: d.medico_id, dir, pid: e.id, nac: e.nac, sexo: e.sexo, ip: p.ip, u: q.uid || null }, c))!.id;
      await ej(`INSERT INTO agenda.cita_estudios (cita_id, item_id, estudio, costo, cobertura, medico_id, recurso_id, duracion_minutos, orden, creado_en)
        VALUES (:c, :i, :est, 0, 0, :m, :r, :min, 0, now())`, { c: cid, i: d.item_id, est: b.item.nombre, m: d.medico_id, r: b.item.r, min: d.minutos }, c);
      await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, 'crear', 'confirmada', :t, now())`,
        { c: cid, u: q.uid, t: `${d.fecha} ${hora} · ${nombre}`.slice(0, 255) }, c);
      const eid = d.evaluaciones ? await evaluacion(c, { pac: e.id, cita: cid, empresa, med: d.medico_id, medU: b.med.u ?? q.uid, u: q.uid, tipo: d.tipo_examen, tipoNom: b.tipo?.nombre ?? '', emp: b.emp.nombre, cargo: e.cargo, area: e.area }) : null;
      if (eid) evals++;
      await ej('INSERT INTO ocupacional.jornada_empleados (jornada_id, paciente_id, cita_id, evaluacion_id, orden) VALUES (:j, :p, :c, :v, :o)', { j: jid, p: e.id, c: cid, v: eid, o: k }, c);
    }
    return { jid, nombre, citas: turnos.length, evals };
  });
  if ('choques' in r && r.choques) {
    const msg = r.fuera ? `${r.fuera}.` : `El médico ya tiene ${r.choques.length === 1 ? 'una cita' : `${r.choques.length} citas`} en esas horas.`;
    return { ok: false, choques: r.choques, msg };
  }
  await registrarLog(q.uid, 'crear_jornada', 'empresas', `Jornada «${r.nombre}» (#${r.jid}): ${r.citas} cita(s) y ${r.evals} evaluación(es) solicitada(s)`, p, { referencia: empresa });
  return { ok: true, id: r.jid, citas: r.citas, evaluaciones: r.evals, msg: `Jornada agendada: ${r.citas} ${r.citas === 1 ? 'cita' : 'citas'}${r.evals ? ` y ${r.evals} ${r.evals === 1 ? 'evaluación solicitada' : 'evaluaciones solicitadas'}` : ''}.` };
}

function minutosEntre(a: string, b: string) {
  const m = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  return m(b) - m(a);
}

interface DatosEval { pac: number; cita: number; empresa: number; med: number; medU: number; u: number; tipo: string; tipoNom: string; emp: string; cargo: string | null; area: string | null }

/** Evaluación «solicitada» ligada a la cita, con el motivo y los datos laborales ya llenos para el médico. */
async function evaluacion(c: Cliente, x: DatosEval) {
  if (await uno('SELECT 1 FROM clinico.evaluaciones WHERE cita_id = :c AND deleted_at IS NULL', { c: x.cita }, c)) return null;
  const codigo = await codigoNuevo(c), col = MOTIVO[x.tipo];
  const r = await uno<{ id: number }>(`INSERT INTO clinico.evaluaciones (codigo, paciente_id, cita_id, empresa_id, medico_firma_id, medico_usuario_id, estado,
      ${col ? `${col}, ` : ''}motivo_otro, lab_empresa_nombre, lab_puesto, lab_departamento, creado_por, creado_en)
    VALUES (:codigo, :pac, :cita, :empresa, :med, :medU, 'solicitada', ${col ? 'true, ' : ''}:otro, :emp, :cargo, :area, :u, now()) RETURNING id::int`,
  { codigo, pac: x.pac, cita: x.cita, empresa: x.empresa, med: x.med, medU: x.medU, otro: !col && x.tipoNom ? x.tipoNom : null, emp: x.emp, cargo: x.cargo, area: x.area, u: x.u }, c);
  return r?.id ?? null;
}

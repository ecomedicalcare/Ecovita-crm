import type { DatosFormPaciente, PacienteEditar, RespuestaGuardarPaciente } from '@ecovita/shared';
import { evaluacionDesdeCita } from '../agenda/evaluacion';
import { pacsDesdeCita } from '../agenda/pacs';
import { ej, tx, uno as fila, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { buscarDuplicados, mensajeDup } from './duplicados';
import { hcAlRegistrar } from './hcAlta';
import { uno } from './filtros';

/**
 * crear_paciente / crear_paciente_ajax / editar_paciente (pacientes-actions.php). Mismas reglas: nombre y apellido
 * obligatorios, «Sin documento» borra cédula y pasaporte, el documento repetido bloquea y el nombre repetido pide
 * confirmar, código PAC-AAAA-NNNNN, menor de edad con tutor (por la fecha, o marcado sin fecha), la cita de origen queda
 * vinculada, y en la edición los datos clínicos van a su historia clínica. Mejora: el código se calcula dentro de una
 * transacción con un candado (pg_advisory_xact_lock), así dos altas a la vez no reciben el mismo.
 */
const q = (sql: string, r: Record<string, unknown>, c?: Cliente) => ej(sql, r, c);
const nulo = (v: string) => (v.trim() === '' ? null : v.trim());

function edadAnios(fn: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fn)) return null;
  const n = new Date(`${fn}T00:00:00`);
  const h = new Date();
  let y = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) y--;
  return y >= 0 ? y : null;
}

/** Columnas comunes del alta y la edición. */
function base(d: DatosFormPaciente) {
  const sinDoc = d.docTipo === 'ninguno';
  return {
    nombre: d.nombre, apellido: d.apellido, sexo: d.sexo, cedula: sinDoc ? null : nulo(d.cedula), pasaporte: sinDoc ? null : nulo(d.pasaporte),
    fn: nulo(d.fechaNacimiento), nac: nulo(d.nacionalidad), tel: nulo(d.telefono), tel2: nulo(d.telefono2), email: nulo(d.email),
    dir: nulo(d.direccion), notas: nulo(d.notas), emp: d.empresaId,
    cargo: d.empresaId ? nulo(d.cargo) : null, area: d.empresaId ? nulo(d.area) : null,
  };
}

/** pmGuardarMenorDoc: documento, menor de edad y tutor (si es adulto, el tutor se borra). */
async function menorDoc(id: number, d: DatosFormPaciente, t?: Cliente) {
  const e = edadAnios(d.fechaNacimiento);
  const menor = e !== null ? e < 18 : d.esMenor;
  await q(
    `UPDATE clinico.pacientes SET sin_documento = :sd, es_menor = :m, tutor_nombre = :tn, tutor_parentesco = :tp, tutor_cedula = :tc, tutor_telefono = :tt WHERE id = :id`,
    { sd: d.docTipo === 'ninguno', m: menor, tn: menor ? nulo(d.tutorNombre) : null, tp: menor ? nulo(d.tutorParentesco) : null,
      tc: menor ? nulo(d.tutorCedula) : null, tt: menor ? nulo(d.tutorTelefono) : null, id },
    t,
  );
}

/**
 * Alta de la ficha dentro de una transacción (la usan Pacientes y la cita nueva de la Agenda, ag-1b): candado del correlativo,
 * revisión del documento repetido con el candado tomado (ag-1a / A6; lanza `{ dup }`), código PAC-AAAA-NNNNN y menor/tutor.
 */
export async function insertarFicha(t: Cliente, yo: number, d: DatosFormPaciente): Promise<{ id: number; codigo: string }> {
  // Candado de la transacción: dos altas a la vez esperan su turno para el correlativo (cuenta también la papelera)
  await t.query("SELECT pg_advisory_xact_lock(hashtext('clinico.pacientes.codigo'))");
  const otra = await buscarDuplicados({ ...d, cedula: d.docTipo === 'ninguno' ? '' : d.cedula, pasaporte: d.docTipo === 'ninguno' ? '' : d.pasaporte });
  if (otra.bloquea) throw Object.assign(new Error('duplicado'), { dup: otra });
  const r = await fila<{ pre: string; n: number }>(
    `SELECT 'PAC-' || extract(year FROM current_date)::int || '-' AS pre,
            coalesce(max(nullif(regexp_replace(split_part(codigo, '-', 3), '\\D', '', 'g'), '')::int), 0) + 1 AS n
       FROM clinico.pacientes WHERE codigo LIKE 'PAC-' || extract(year FROM current_date)::int || '-%'`,
    {}, t,
  );
  const codigo = `${r!.pre}${String(r!.n).padStart(5, '0')}`;
  const ins = await fila<{ id: number }>(
    `INSERT INTO clinico.pacientes (codigo, nombre, apellido, sexo, cedula, pasaporte, fecha_nacimiento, nacionalidad, telefono, telefono2, email, direccion, notas, creado_por, empresa_id, cargo, area)
     VALUES (:codigo, :nombre, :apellido, :sexo, :cedula, :pasaporte, :fn, :nac, :tel, :tel2, :email, :dir, :notas, :yo, :emp, :cargo, :area) RETURNING id`,
    { ...base(d), codigo, yo }, t,
  );
  const id = Number(ins!.id);
  await menorDoc(id, d, t);
  return { id, codigo };
}

export async function crearPaciente(yo: number, d: DatosFormPaciente, puedeVincular: boolean, p: Peticion, puedeHc = false): Promise<RespuestaGuardarPaciente> {
  const dup = await buscarDuplicados({ ...d, cedula: d.docTipo === 'ninguno' ? '' : d.cedula, pasaporte: d.docTipo === 'ninguno' ? '' : d.pasaporte });
  if (dup.bloquea || (dup.existe && !d.confirmarDuplicado)) return { success: false, error: mensajeDup(dup), duplicado: dup };
  let id = 0;
  let codigo = '';
  try {
    await tx(async (t) => { ({ id, codigo } = await insertarFicha(t, yo, d)); });
  } catch (e) {
    const otra = (e as { dup?: typeof dup }).dup;
    if (otra) return { success: false, error: mensajeDup(otra), duplicado: otra };
    console.error('[pacientes] crear', (e as Error).message);
    return { success: false, error: 'No se pudo guardar el paciente. Intenta de nuevo.' };
  }
  const nombre = `${d.nombre} ${d.apellido}`;
  await registrarLog(yo, 'crear', 'pacientes', `Paciente ${nombre} (id=${id})${dup.existe ? ` — creado pese a posible duplicado de #${dup.coincidencias[0]!.id}` : ''}`, p, { referencia: id });
  if (d.fromCita && puedeVincular) {
    const m = await q('UPDATE agenda.citas SET paciente_id = :id WHERE id = :c AND paciente_id IS NULL AND deleted_at IS NULL', { id, c: d.fromCita });
    if (m) {
      await registrarLog(yo, 'vincular_cita', 'pacientes', `Paciente id=${id} vinculado a la cita #${d.fromCita}`, p, { referencia: id });
      await pacsDesdeCita(Number(d.fromCita), id, yo, p); // sus estudios de imagen pasan a PACS, como el CRM
      await evaluacionDesdeCita(Number(d.fromCita), id, yo, p); // y su evaluación médica «solicitada» si la cita ya se completó
    }
  }
  const hc = await hcAlRegistrar(yo, id, d, puedeHc, p);
  return { success: true, id, codigo, nombreCompleto: nombre, mensaje: `Paciente ${nombre} registrado correctamente.${hc ? ` Se creó su historia clínica ${hc} con los datos clínicos.` : ''}` };
}

export async function editarPaciente(yo: number, id: number, d: DatosFormPaciente, p: Peticion): Promise<RespuestaGuardarPaciente> {
  const actual = await uno<{ id: number; codigo: string | null }>('SELECT id, codigo FROM clinico.pacientes WHERE id = :id AND deleted_at IS NULL', { id });
  if (!actual) return { success: false, error: 'El paciente no existe.' };
  const b = base(d);
  if (b.cedula || b.pasaporte) {
    const dup = await buscarDuplicados({ cedula: b.cedula ?? '', pasaporte: b.pasaporte ?? '' }, id);
    if (dup.bloquea) {
      const c = dup.coincidencias[0]!;
      return { success: false, error: `Ese documento ya lo tiene otro paciente: ${c.nombreCompleto}${c.codigo ? ` (${c.codigo})` : ''}.` };
    }
  }
  try {
    await tx(async (t) => {
      await q(
        `UPDATE clinico.pacientes SET nombre = :nombre, apellido = :apellido, sexo = :sexo, cedula = :cedula, pasaporte = :pasaporte, fecha_nacimiento = :fn,
                telefono = :tel, telefono2 = :tel2, email = :email, nacionalidad = :nac, direccion = :dir, notas = :notas, empresa_id = :emp, cargo = :cargo, area = :area,
                actualizado_por = :yo
          WHERE id = :id`,
        { ...b, yo, id },
        t,
      );
      await menorDoc(id, d, t);
      await q(
        `UPDATE clinico.historias_clinicas SET tipo_sangre = :ts, estado_civil = :ec, ocupacion = :oc, seguro_medico = :sm, numero_poliza = :np, actualizado_por = :yo
          WHERE id = (SELECT min(id) FROM clinico.historias_clinicas WHERE paciente_id = :id AND deleted_at IS NULL)`,
        { ts: d.tipoSangre, ec: nulo(d.estadoCivil), oc: nulo(d.ocupacion), sm: nulo(d.seguroMedico), np: nulo(d.numeroPoliza), id, yo },
        t,
      );
    });
  } catch (e) {
    console.error('[pacientes] editar', (e as Error).message);
    return { success: false, error: 'No se pudieron guardar los cambios. Intenta de nuevo.' };
  }
  await registrarLog(yo, 'editar', 'pacientes', `Paciente id=${id}`, p, { referencia: id });
  return { success: true, id, codigo: actual.codigo, nombreCompleto: `${d.nombre} ${d.apellido}`, mensaje: 'Datos actualizados correctamente.' };
}

/** Datos guardados para el formulario de edición. */
export async function datosEditar(id: number): Promise<PacienteEditar | null> {
  const r = await uno<Record<string, string | number | null>>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.cedula, p.pasaporte, p.fecha_nacimiento AS fn, p.nacionalidad, p.telefono,
            p.telefono2, p.email, p.direccion, p.notas, p.empresa_id, p.cargo, p.area, p.foto,
            p.sin_documento::int AS sin_documento, p.es_menor::int AS es_menor, p.tutor_nombre, p.tutor_parentesco, p.tutor_cedula, p.tutor_telefono,
            hc.id AS hc_id, hc.tipo_sangre, hc.estado_civil, hc.ocupacion, hc.seguro_medico, hc.numero_poliza
       FROM clinico.pacientes p
       LEFT JOIN clinico.historias_clinicas hc ON hc.id = (SELECT min(id) FROM clinico.historias_clinicas WHERE paciente_id = p.id AND deleted_at IS NULL)
      WHERE p.id = :id AND p.deleted_at IS NULL`,
    { id },
  );
  if (!r) return null;
  const s = (k: string) => (r[k] === null || r[k] === undefined ? '' : String(r[k]));
  const fn = s('fn').startsWith('0000') ? '' : s('fn');
  return {
    id: Number(r.id), codigo: (r.codigo as string) ?? null, foto: (r.foto as string) ?? null, hcId: r.hc_id ? Number(r.hc_id) : null,
    nombre: s('nombre'), apellido: s('apellido'), sexo: (['M', 'F'].includes(s('sexo')) ? s('sexo') : 'Otro') as 'M' | 'F' | 'Otro',
    docTipo: Number(r.sin_documento) ? 'ninguno' : !s('cedula') && s('pasaporte') ? 'pasaporte' : 'cedula',
    cedula: s('cedula'), pasaporte: s('pasaporte'), fechaNacimiento: fn, nacionalidad: s('nacionalidad'), telefono: s('telefono'), telefono2: s('telefono2'),
    email: s('email'), direccion: s('direccion'), notas: s('notas'), empresaId: r.empresa_id ? Number(r.empresa_id) : null, cargo: s('cargo'), area: s('area'), esMenor: !!Number(r.es_menor),
    tutorNombre: s('tutor_nombre'), tutorParentesco: s('tutor_parentesco'), tutorCedula: s('tutor_cedula'), tutorTelefono: s('tutor_telefono'),
    tipoSangre: (s('tipo_sangre') || 'Desconocido') as PacienteEditar['tipoSangre'], estadoCivil: s('estado_civil') || 'soltero', ocupacion: s('ocupacion'),
    seguroMedico: s('seguro_medico'), numeroPoliza: s('numero_poliza'),
  };
}

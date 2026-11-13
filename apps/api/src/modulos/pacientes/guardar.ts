import { QueryTypes } from 'sequelize';
import type { DatosFormPaciente, PacienteEditar, RespuestaGuardarPaciente } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { buscarDuplicados, mensajeDup } from './duplicados';
import { hayColumna, hayTabla, uno } from './filtros';

/**
 * crear_paciente / crear_paciente_ajax / editar_paciente (pacientes-actions.php). Mismas reglas: nombre y apellido
 * obligatorios, «Sin documento» borra cédula y pasaporte, el documento repetido bloquea y el nombre repetido pide
 * confirmar, código PAC-AAAA-NNNNN, menor de edad con tutor (por la fecha, o marcado sin fecha), la cita de origen queda
 * vinculada, y en la edición los datos clínicos van a su historia clínica. Mejora: el código se calcula dentro de una
 * transacción con bloqueo, así dos altas a la vez no reciben el mismo.
 */
const q = (sql: string, r: Record<string, unknown>, t?: unknown) => sequelize().query(sql, { replacements: r, transaction: t as never });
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
  };
}

/** pmGuardarMenorDoc: documento, menor de edad y tutor (si es adulto, el tutor se borra). */
async function menorDoc(id: number, d: DatosFormPaciente, t?: unknown) {
  if (!(await hayColumna('pacientes', 'es_menor'))) return;
  const e = edadAnios(d.fechaNacimiento);
  const menor = e !== null ? e < 18 : d.esMenor;
  await q(
    `UPDATE pacientes SET sin_documento = :sd, es_menor = :m, tutor_nombre = :tn, tutor_parentesco = :tp, tutor_cedula = :tc, tutor_telefono = :tt WHERE id = :id`,
    { sd: d.docTipo === 'ninguno' ? 1 : 0, m: menor ? 1 : 0, tn: menor ? nulo(d.tutorNombre) : null, tp: menor ? nulo(d.tutorParentesco) : null,
      tc: menor ? nulo(d.tutorCedula) : null, tt: menor ? nulo(d.tutorTelefono) : null, id },
    t,
  );
}

export async function crearPaciente(yo: number, d: DatosFormPaciente, puedeVincular: boolean, p: Peticion): Promise<RespuestaGuardarPaciente> {
  const dup = await buscarDuplicados({ ...d, cedula: d.docTipo === 'ninguno' ? '' : d.cedula, pasaporte: d.docTipo === 'ninguno' ? '' : d.pasaporte });
  if (dup.bloquea || (dup.existe && !d.confirmarDuplicado)) return { success: false, error: mensajeDup(dup), duplicado: dup };
  const b = base(d);
  let id = 0;
  let codigo = '';
  try {
    await sequelize().transaction(async (t) => {
      const [r] = (await sequelize().query(
        `SELECT CONCAT('PAC-', YEAR(CURDATE()), '-') AS pre,
                IFNULL(MAX(CAST(SUBSTRING_INDEX(codigo, '-', -1) AS UNSIGNED)), 0) + 1 AS n
           FROM pacientes WHERE codigo LIKE CONCAT('PAC-', YEAR(CURDATE()), '-%') FOR UPDATE`,
        { type: QueryTypes.SELECT, transaction: t },
      )) as { pre: string; n: number }[];
      codigo = `${r!.pre}${String(r!.n).padStart(5, '0')}`;
      const [ins] = (await q(
        `INSERT INTO pacientes (codigo, nombre, apellido, sexo, cedula, pasaporte, fecha_nacimiento, nacionalidad, telefono, telefono2, email, direccion, notas, creado_por, empresa_id)
         VALUES (:codigo, :nombre, :apellido, :sexo, :cedula, :pasaporte, :fn, :nac, :tel, :tel2, :email, :dir, :notas, :yo, :emp)`,
        { ...b, codigo, yo },
        t,
      )) as unknown as [number, unknown];
      id = Number(ins);
      await menorDoc(id, d, t);
    });
  } catch (e) {
    console.error('[pacientes] crear', (e as Error).message);
    return { success: false, error: 'No se pudo guardar el paciente. Intenta de nuevo.' };
  }
  const nombre = `${d.nombre} ${d.apellido}`;
  await registrarLog(yo, 'crear', 'pacientes', `Paciente ${nombre} (id=${id})${dup.existe ? ` — creado pese a posible duplicado de #${dup.coincidencias[0]!.id}` : ''}`, p, { referencia: id });
  if (d.fromCita && puedeVincular && (await hayColumna('citas', 'paciente_id'))) {
    const [, m] = (await q('UPDATE citas SET paciente_id = :id WHERE id = :c AND (paciente_id IS NULL OR paciente_id = 0)', { id, c: d.fromCita })) as [unknown, { affectedRows?: number }];
    if (m?.affectedRows) await registrarLog(yo, 'vincular_cita', 'pacientes', `Paciente id=${id} vinculado a la cita #${d.fromCita}`, p, { referencia: id });
  }
  return { success: true, id, codigo, nombreCompleto: nombre, mensaje: `Paciente ${nombre} registrado correctamente.` };
}

export async function editarPaciente(yo: number, id: number, d: DatosFormPaciente, p: Peticion): Promise<RespuestaGuardarPaciente> {
  const actual = await uno<{ id: number; codigo: string | null }>('SELECT id, codigo FROM pacientes WHERE id = :id', { id });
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
    await sequelize().transaction(async (t) => {
      await q(
        `UPDATE pacientes SET nombre = :nombre, apellido = :apellido, sexo = :sexo, cedula = :cedula, pasaporte = :pasaporte, fecha_nacimiento = :fn,
                telefono = :tel, telefono2 = :tel2, email = :email, nacionalidad = :nac, direccion = :dir, notas = :notas, empresa_id = :emp, updated_by = :yo
          WHERE id = :id`,
        { ...b, yo, id },
        t,
      );
      await menorDoc(id, d, t);
      if (await hayTabla('historia_clinica'))
        await q(
          `UPDATE historia_clinica SET tipo_sangre = :ts, estado_civil = :ec, ocupacion = :oc, seguro_medico = :sm, numero_poliza = :np WHERE paciente_id = :id ORDER BY id LIMIT 1`,
          { ts: d.tipoSangre, ec: nulo(d.estadoCivil), oc: nulo(d.ocupacion), sm: nulo(d.seguroMedico), np: nulo(d.numeroPoliza), id },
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
  const menor = await hayColumna('pacientes', 'es_menor');
  const hc = await hayTabla('historia_clinica');
  const r = await uno<Record<string, string | number | null>>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.cedula, p.pasaporte, DATE_FORMAT(p.fecha_nacimiento, '%Y-%m-%d') AS fn, p.nacionalidad, p.telefono,
            p.telefono2, p.email, p.direccion, p.notas, p.empresa_id, p.foto,
            ${menor ? 'p.sin_documento, p.es_menor, p.tutor_nombre, p.tutor_parentesco, p.tutor_cedula, p.tutor_telefono' : '0 AS sin_documento, 0 AS es_menor, NULL AS tutor_nombre, NULL AS tutor_parentesco, NULL AS tutor_cedula, NULL AS tutor_telefono'},
            ${hc ? 'hc.id AS hc_id, hc.tipo_sangre, hc.estado_civil, hc.ocupacion, hc.seguro_medico, hc.numero_poliza' : 'NULL AS hc_id, NULL AS tipo_sangre, NULL AS estado_civil, NULL AS ocupacion, NULL AS seguro_medico, NULL AS numero_poliza'}
       FROM pacientes p ${hc ? 'LEFT JOIN historia_clinica hc ON hc.id = (SELECT MIN(id) FROM historia_clinica WHERE paciente_id = p.id)' : ''}
      WHERE p.id = :id`,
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
    email: s('email'), direccion: s('direccion'), notas: s('notas'), empresaId: r.empresa_id ? Number(r.empresa_id) : null, esMenor: !!Number(r.es_menor),
    tutorNombre: s('tutor_nombre'), tutorParentesco: s('tutor_parentesco'), tutorCedula: s('tutor_cedula'), tutorTelefono: s('tutor_telefono'),
    tipoSangre: (s('tipo_sangre') || 'Desconocido') as PacienteEditar['tipoSangre'], estadoCivil: s('estado_civil') || 'soltero', ocupacion: s('ocupacion'),
    seguroMedico: s('seguro_medico'), numeroPoliza: s('numero_poliza'),
  };
}

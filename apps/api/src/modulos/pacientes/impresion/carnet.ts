import type { CarnetPaciente, RespuestaCarnets } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { sel } from '../filtros';
import { centroDoc } from './centro';
import { edadTxt, fechaOk, nulo, txt } from './util';

/**
 * Carnet del paciente (pacientes-carnet.php): los datos de uno o varios pacientes activos (hasta 100) y los del centro.
 * Menor de edad = menos de 18 años por la fecha de nacimiento; sin fecha, la marca guardada (pmEsMenor).
 */
export async function carnets(ids: number[]): Promise<RespuestaCarnets> {
  const centro = await centroDoc();
  if (!ids.length) return { centro, pacientes: [] };
  const filas = await sel<Record<string, unknown>>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.fecha_nacimiento AS fn, p.cedula, p.pasaporte, p.telefono, p.foto,
            array_to_string(p.etiquetas, ',') AS etiquetas, p.es_menor::int AS es_menor, p.tutor_nombre, p.tutor_parentesco, p.tutor_telefono,
            hc.tipo_sangre, hc.seguro_medico, hc.numero_expediente
       FROM clinico.pacientes p
       LEFT JOIN clinico.historias_clinicas hc ON hc.id = (SELECT min(id) FROM clinico.historias_clinicas WHERE paciente_id = p.id AND deleted_at IS NULL)
      WHERE p.id IN (:ids) AND p.activo AND p.deleted_at IS NULL`,
    { ids },
  );
  const orden = new Map(ids.map((id, i) => [id, i]));
  const pacientes = filas
    .map((r): CarnetPaciente => {
      const fn = fechaOk(r.fn);
      const anios = fn ? Number(edadTxt(fn).match(/^(\d+) años?/)?.[1] ?? 0) : null;
      const sangre = txt(r.tipo_sangre);
      return {
        id: Number(r.id),
        codigo: nulo(r.codigo),
        nombre: txt(r.nombre),
        apellido: txt(r.apellido),
        sexo: nulo(r.sexo),
        fechaNacimiento: fn,
        edadTxt: edadTxt(fn),
        cedula: nulo(r.cedula),
        pasaporte: nulo(r.pasaporte),
        telefono: nulo(r.telefono),
        foto: nulo(r.foto),
        tipoSangre: sangre && sangre !== 'Desconocido' ? sangre : null,
        seguro: nulo(r.seguro_medico),
        expediente: nulo(r.numero_expediente),
        esMenor: fn ? (anios ?? 0) < 18 : !!Number(r.es_menor),
        tutorNombre: nulo(r.tutor_nombre),
        tutorParentesco: nulo(r.tutor_parentesco),
        tutorTelefono: nulo(r.tutor_telefono),
        etiquetas: [...new Set(txt(r.etiquetas).split(',').map((x) => x.trim()).filter((k) => k in ETIQUETAS_PACIENTE))],
      };
    })
    .sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0));
  return { centro, pacientes };
}

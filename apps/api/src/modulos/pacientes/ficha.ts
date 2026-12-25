import type { DatosFicha, FichaPaciente } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { COMPLETITUD, faltan, sel, uno } from './filtros';
import { listasFicha } from './ficha-listas';
import { sinInforme } from '../clinico/cobroListas';

/**
 * Ficha del paciente (pacientes.php › modo ver). Los datos del paciente, su historia clínica, la empresa y la completitud
 * van aquí; las listas de cada pestaña en ficha-listas.ts. Las fechas salen como texto en hora de Santo Domingo.
 */
export const F = (c: string) => `to_char(${c}, 'YYYY-MM-DD"T"HH24:MI:SS')`;
const txt = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));

function edad(fn: string | null): number | null {
  if (!fn || fn.startsWith('0000')) return null;
  const n = new Date(`${fn.slice(0, 10)}T00:00:00`);
  const h = new Date();
  let y = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) y--;
  return y;
}

async function paciente(id: number): Promise<FichaPaciente | null> {
  const r = await uno<Record<string, unknown>>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.fecha_nacimiento AS fn, p.nacionalidad, p.cedula, p.pasaporte, p.telefono,
            p.email, p.direccion, p.foto, p.empresa_id, array_to_string(p.etiquetas, ',') AS etiquetas,
            p.sin_documento::int AS sin_documento, p.es_menor::int AS es_menor, p.tutor_nombre, p.tutor_parentesco, p.tutor_cedula, p.tutor_telefono,
            hc.id AS hc_id, hc.numero_expediente, hc.tipo_sangre, hc.seguro_medico, hc.numero_poliza, ${F('hc.actualizado_en')} AS hc_upd,
            ${COMPLETITUD} AS completitud
       FROM clinico.pacientes p
       LEFT JOIN clinico.historias_clinicas hc ON hc.id = (SELECT min(id) FROM clinico.historias_clinicas WHERE paciente_id = p.id AND deleted_at IS NULL)
      WHERE p.id = :id AND p.activo AND p.deleted_at IS NULL`,
    { id },
  );
  if (!r) return null;
  const fn = txt(r.fn) && !String(r.fn).startsWith('0000') ? String(r.fn) : null;
  const e = edad(fn);
  const esMenor = e !== null ? e < 18 : !!Number(r.es_menor);
  let empresa: FichaPaciente['empresa'] = null;
  if (r.empresa_id) {
    const em = await uno<{ nombre: string; sector: string | null }>('SELECT nombre, sector FROM ocupacional.empresas WHERE id = :e', { e: r.empresa_id });
    if (em) empresa = { nombre: em.nombre, sector: em.sector };
  }
  const f = faltan({ ...r, fecha_nacimiento: fn } as never);
  return {
    id: Number(r.id), codigo: txt(r.codigo), nombre: String(r.nombre ?? ''), apellido: String(r.apellido ?? ''), sexo: txt(r.sexo), fechaNacimiento: fn,
    nacionalidad: txt(r.nacionalidad), cedula: txt(r.cedula), pasaporte: txt(r.pasaporte), sinDocumento: !!Number(r.sin_documento), telefono: txt(r.telefono),
    email: txt(r.email), direccion: txt(r.direccion), foto: txt(r.foto), empresaId: r.empresa_id ? Number(r.empresa_id) : null,
    etiquetas: String(r.etiquetas ?? '').split(',').map((x) => x.trim()).filter((x) => x in ETIQUETAS_PACIENTE),
    esMenor, tutor: esMenor && txt(r.tutor_nombre) ? { nombre: String(r.tutor_nombre), parentesco: txt(r.tutor_parentesco), cedula: txt(r.tutor_cedula), telefono: txt(r.tutor_telefono) } : null,
    hc: r.hc_id ? { id: Number(r.hc_id), expediente: txt(r.numero_expediente), tipoSangre: txt(r.tipo_sangre), seguro: txt(r.seguro_medico), poliza: txt(r.numero_poliza), actualizada: txt(r.hc_upd) } : null,
    empresa, completitud: Number(r.completitud), faltan: f.map((x) => ({ k: x.k, txt: x.txt, peso: x.peso })),
  };
}

export interface PermisosFicha { notas: boolean; indicaciones: boolean; docs: boolean }

export async function ficha(id: number, puede: PermisosFicha): Promise<DatosFicha | null> {
  const p = await paciente(id);
  if (!p) return null;
  const listas = await listasFicha(p, puede);
  let alergias: DatosFicha['alergias'] = [];
  let ultimaConsulta: DatosFicha['ultimaConsulta'] = null;
  let tratamientos: DatosFicha['tratamientos'] = [];
  let consultas: NonNullable<DatosFicha['consultas']> = [];
  if (p.hc) {
    const h = p.hc.id;
    alergias = await sel(
      `SELECT agente, severidad FROM clinico.hc_alergias WHERE historia_clinica_id = :h AND deleted_at IS NULL
        ORDER BY coalesce(array_position(ARRAY['anafilaxia','severa','moderada','leve'], severidad::text), 0) LIMIT 10`, { h });
    const c = await uno<{ motivo: string | null; dx: string | null; fecha: string }>(
      `SELECT motivo_consulta AS motivo, diagnostico_cie10 AS dx, ${F('coalesce(fecha_consulta, creado_en)')} AS fecha FROM clinico.hc_consultas
        WHERE historia_clinica_id = :h AND deleted_at IS NULL ORDER BY coalesce(fecha_consulta, creado_en) DESC NULLS LAST LIMIT 1`, { h },
    );
    ultimaConsulta = c ?? null;
    // fcu-1c: la línea de vida del paciente también muestra sus consultas (solo las cerradas: el borrador es del médico)
    consultas = (await sel<{ id: string; fecha: string; motivo: string | null; dx: string | null }>(
      `SELECT id, ${F('coalesce(fecha_consulta, creado_en)')} AS fecha, motivo_consulta AS motivo, nullif(concat_ws(' · ', diagnostico_cie10, diagnostico_nombre), '') AS dx
         FROM clinico.hc_consultas WHERE historia_clinica_id = :h AND deleted_at IS NULL AND coalesce(estado, 'cerrada') = 'cerrada' ORDER BY coalesce(fecha_consulta, creado_en) DESC NULLS LAST LIMIT 100`, { h },
    )).map((c) => ({ ...c, id: Number(c.id) }));
    tratamientos = await sel('SELECT medicamento, dosis, frecuencia FROM clinico.hc_tratamientos WHERE historia_clinica_id = :h AND activo AND deleted_at IS NULL LIMIT 5', { h });
  }
  return { paciente: p, ...listas, alergias, ultimaConsulta, consultas, tratamientos, sin_informe: await sinInforme(id) }; // fin-13g
}

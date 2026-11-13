import type { DatosFicha, FichaPaciente } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { COMPLETITUD, faltan, hayColumna, hayTabla, sel, uno } from './filtros';
import { listasFicha } from './ficha-listas';

/**
 * Ficha del paciente (pacientes.php › modo ver). Los datos del paciente, su historia clínica, la empresa y la completitud
 * van aquí; las listas de cada pestaña en ficha-listas.ts. Las fechas salen como texto en la zona de la base.
 */
export const F = (c: string) => `DATE_FORMAT(${c}, '%Y-%m-%dT%H:%i:%s')`;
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
  const menor = await hayColumna('pacientes', 'es_menor');
  const etq = await hayColumna('pacientes', 'etiquetas');
  const hcOk = await hayTabla('historia_clinica');
  const r = await uno<Record<string, unknown>>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, DATE_FORMAT(p.fecha_nacimiento, '%Y-%m-%d') AS fn, p.nacionalidad, p.cedula, p.pasaporte, p.telefono,
            p.email, p.direccion, p.foto, p.empresa_id, ${etq ? 'p.etiquetas' : 'NULL AS etiquetas'},
            ${menor ? 'p.sin_documento, p.es_menor, p.tutor_nombre, p.tutor_parentesco, p.tutor_cedula, p.tutor_telefono' : '0 AS sin_documento, 0 AS es_menor, NULL AS tutor_nombre, NULL AS tutor_parentesco, NULL AS tutor_cedula, NULL AS tutor_telefono'},
            ${hcOk ? `hc.id AS hc_id, hc.numero_expediente, hc.tipo_sangre, hc.seguro_medico, hc.numero_poliza, ${F('hc.updated_at')} AS hc_upd` : 'NULL AS hc_id, NULL AS numero_expediente, NULL AS tipo_sangre, NULL AS seguro_medico, NULL AS numero_poliza, NULL AS hc_upd'},
            ${hcOk ? COMPLETITUD : '0'} AS completitud
       FROM pacientes p ${hcOk ? 'LEFT JOIN historia_clinica hc ON hc.id = (SELECT MIN(id) FROM historia_clinica WHERE paciente_id = p.id)' : ''}
      WHERE p.id = :id AND p.activo = 1`,
    { id },
  );
  if (!r) return null;
  const fn = txt(r.fn) && !String(r.fn).startsWith('0000') ? String(r.fn) : null;
  const e = edad(fn);
  const esMenor = e !== null ? e < 18 : !!Number(r.es_menor);
  let empresa: FichaPaciente['empresa'] = null;
  if (r.empresa_id && (await hayTabla('empresas'))) {
    const sector = (await hayColumna('empresas', 'sector')) ? 'sector' : 'NULL AS sector';
    const em = await uno<{ nombre: string; sector: string | null }>(`SELECT nombre, ${sector} FROM empresas WHERE id = :e`, { e: r.empresa_id });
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
  if (p.hc) {
    const h = p.hc.id;
    if (await hayTabla('hc_alergias'))
      alergias = await sel("SELECT agente, severidad FROM hc_alergias WHERE historia_clinica_id = :h ORDER BY FIELD(severidad,'anafilaxia','severa','moderada','leve') LIMIT 10", { h });
    if (await hayTabla('hc_consultas')) {
      const c = await uno<{ motivo: string | null; dx: string | null; fecha: string }>(
        `SELECT motivo_consulta AS motivo, diagnostico_cie10 AS dx, ${F('created_at')} AS fecha FROM hc_consultas WHERE historia_clinica_id = :h ORDER BY created_at DESC LIMIT 1`, { h },
      ).catch(() => undefined);
      ultimaConsulta = c ?? null;
    }
    if (await hayTabla('hc_tratamientos'))
      tratamientos = await sel('SELECT medicamento, dosis, frecuencia FROM hc_tratamientos WHERE historia_clinica_id = :h AND activo = 1 LIMIT 5', { h });
  }
  return { paciente: p, ...listas, alergias, ultimaConsulta, tratamientos };
}

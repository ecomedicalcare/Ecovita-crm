import { fechaTexto } from '@/lib/pg';
import { sel } from '../filtros';

/**
 * Lectura en lote de las historias clínicas para el ZIP (una consulta por tabla para los 100 pacientes, no 7 por
 * paciente como el CRM), en PostgreSQL y sin lo que está en la papelera. Se usa SELECT * igual que hc-exportar-pdf.php.
 * Las notas privadas no se leen nunca.
 */
export type Fila = Record<string, unknown>;
export const val = (v: unknown) => (v instanceof Date ? fechaTexto(v) : v === null || v === undefined ? '' : String(v).trim());

const porClave = (filas: Fila[], k: string) => {
  const m = new Map<number, Fila[]>();
  for (const f of filas) {
    const id = Number(f[k]);
    m.set(id, [...(m.get(id) ?? []), f]);
  }
  return m;
};
const lista = (_tabla: string, sql: string, r: Record<string, unknown>) => sel<Fila>(sql, r);
const VIVA = 'deleted_at IS NULL';

export interface DatosHc {
  hc: Fila;
  pac: Fila;
  alergias: Fila[];
  ap: Fila | null;
  af: Fila | null;
  meds: Fila[];
  vacunas: Fila[];
  consultas: Fila[];
  signos: Map<number, Fila>;
  medicos: Map<number, Fila>;
  trConsulta: Map<number, Fila[]>;
  adendas: Map<number, Fila[]>;
}

/** Devuelve la HC de cada paciente pedido (en el mismo orden) y los que no tienen. */
export async function leerHcs(ids: number[]): Promise<{ datos: DatosHc[]; sinHc: Fila[] }> {
  if (!ids.length) return { datos: [], sinHc: [] };
  const pacs = await sel<Fila>(`SELECT * FROM clinico.pacientes WHERE id IN (:ids) AND activo AND ${VIVA}`, { ids });
  const hcsTodas = await sel<Fila>(`SELECT * FROM clinico.historias_clinicas WHERE paciente_id IN (:ids) AND ${VIVA} ORDER BY id`, { ids });
  const hcDe = new Map<number, Fila>();
  for (const h of hcsTodas) if (!hcDe.has(Number(h.paciente_id))) hcDe.set(Number(h.paciente_id), h);
  const hcIds = [...hcDe.values()].map((h) => Number(h.id));
  const r = { h: hcIds.length ? hcIds : [0] };

  const alergias = porClave(await lista('', `SELECT * FROM clinico.hc_alergias WHERE historia_clinica_id IN (:h) AND ${VIVA}
    ORDER BY coalesce(array_position(ARRAY['anafilaxia','severa','moderada','leve'], severidad::text), 0)`, r), 'historia_clinica_id');
  const ap = porClave(await lista('', `SELECT * FROM clinico.hc_antecedentes_personales WHERE historia_clinica_id IN (:h) AND ${VIVA}`, r), 'historia_clinica_id');
  const af = porClave(await lista('', `SELECT * FROM clinico.hc_antecedentes_familiares WHERE historia_clinica_id IN (:h) AND ${VIVA}`, r), 'historia_clinica_id');
  const meds = porClave(await lista('', `SELECT * FROM clinico.hc_tratamientos WHERE historia_clinica_id IN (:h) AND activo AND ${VIVA} ORDER BY fecha_inicio DESC NULLS LAST`, r), 'historia_clinica_id');
  const vacunas = porClave(await lista('', `SELECT * FROM clinico.hc_vacunas WHERE historia_clinica_id IN (:h) AND ${VIVA} ORDER BY fecha_aplicacion DESC NULLS LAST`, r), 'historia_clinica_id');

  // Consultas: solo cerradas y no borradas (los borradores y la papelera nunca salen en el PDF)
  const consultas = await lista('', `SELECT *, creado_en AS created_at FROM clinico.hc_consultas WHERE historia_clinica_id IN (:h) AND ${VIVA} AND estado = 'cerrada'
    ORDER BY fecha_consulta DESC NULLS LAST, id DESC`, r);
  const cIds = consultas.map((c) => Number(c.id));
  const rc = { c: cIds.length ? cIds : [0] };
  const signos = new Map((await lista('', `SELECT * FROM clinico.hc_signos_vitales WHERE consulta_id IN (:c) AND ${VIVA}`, rc)).map((s) => [Number(s.consulta_id), s]));
  const trConsulta = porClave(await lista('', `SELECT * FROM clinico.hc_tratamientos WHERE consulta_id IN (:c) AND ${VIVA} ORDER BY id`, rc), 'consulta_id');
  const adendas = porClave(await lista('', `SELECT *, creado_en AS created_at FROM clinico.hc_adendas WHERE consulta_id IN (:c) AND ${VIVA} ORDER BY creado_en`, rc), 'consulta_id');
  const mIds = [...new Set(consultas.map((c) => Number(c.medico_id)).filter((n) => n > 0))];
  const medicos = new Map((mIds.length ? await lista('', 'SELECT id, nombre, apellido FROM clinico.medicos WHERE id IN (:m)', { m: mIds }) : []).map((m) => [Number(m.id), m]));
  const consDe = porClave(consultas, 'historia_clinica_id');

  const pacDe = new Map(pacs.map((p) => [Number(p.id), p]));
  const datos: DatosHc[] = [];
  const sinHc: Fila[] = [];
  for (const id of ids) {
    const pac = pacDe.get(id);
    if (!pac) continue;
    const hc = hcDe.get(id);
    if (!hc) {
      sinHc.push(pac);
      continue;
    }
    const h = Number(hc.id);
    datos.push({
      hc, pac, alergias: alergias.get(h) ?? [], ap: ap.get(h)?.[0] ?? null, af: af.get(h)?.[0] ?? null, meds: meds.get(h) ?? [],
      vacunas: vacunas.get(h) ?? [], consultas: consDe.get(h) ?? [], signos, medicos, trConsulta, adendas,
    });
  }
  return { datos, sinHc };
}

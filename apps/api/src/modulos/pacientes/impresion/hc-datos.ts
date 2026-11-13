import { fechaBd } from '@/lib/db';
import { hayColumna, hayTabla, sel } from '../filtros';

/**
 * Lectura en lote de las historias clínicas para el ZIP (una consulta por tabla para los 100 pacientes, no 7 por
 * paciente como el CRM). Se usa SELECT * igual que hc-exportar-pdf.php: las columnas que falten en una instalación
 * vieja quedan vacías. Las notas privadas no se leen nunca.
 */
export type Fila = Record<string, unknown>;
export const val = (v: unknown) => (v instanceof Date ? fechaBd(v) : v === null || v === undefined ? '' : String(v).trim());

const porClave = (filas: Fila[], k: string) => {
  const m = new Map<number, Fila[]>();
  for (const f of filas) {
    const id = Number(f[k]);
    m.set(id, [...(m.get(id) ?? []), f]);
  }
  return m;
};
const lista = async (tabla: string, sql: string, r: Record<string, unknown>) => ((await hayTabla(tabla)) ? sel<Fila>(sql, r) : []);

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
  if (!ids.length || !(await hayTabla('historia_clinica'))) return { datos: [], sinHc: [] };
  const pacs = await sel<Fila>('SELECT * FROM pacientes WHERE id IN (:ids) AND activo = 1', { ids });
  const hcsTodas = await sel<Fila>('SELECT * FROM historia_clinica WHERE paciente_id IN (:ids) ORDER BY id', { ids });
  const hcDe = new Map<number, Fila>();
  for (const h of hcsTodas) if (!hcDe.has(Number(h.paciente_id))) hcDe.set(Number(h.paciente_id), h);
  const hcIds = [...hcDe.values()].map((h) => Number(h.id));
  const r = { h: hcIds.length ? hcIds : [0] };

  const conSev = await hayColumna('hc_alergias', 'severidad');
  const alergias = porClave(await lista('hc_alergias', `SELECT * FROM hc_alergias WHERE historia_clinica_id IN (:h)${conSev ? " ORDER BY FIELD(severidad,'anafilaxia','severa','moderada','leve')" : ''}`, r), 'historia_clinica_id');
  const ap = porClave(await lista('hc_antecedentes_personales', 'SELECT * FROM hc_antecedentes_personales WHERE historia_clinica_id IN (:h)', r), 'historia_clinica_id');
  const af = porClave(await lista('hc_antecedentes_familiares', 'SELECT * FROM hc_antecedentes_familiares WHERE historia_clinica_id IN (:h)', r), 'historia_clinica_id');
  const fIni = (await hayColumna('hc_tratamientos', 'fecha_inicio')) ? 'fecha_inicio' : 'id';
  const meds = porClave(await lista('hc_tratamientos', `SELECT * FROM hc_tratamientos WHERE historia_clinica_id IN (:h) AND activo = 1 ORDER BY ${fIni} DESC`, r), 'historia_clinica_id');
  const fVac = (await hayColumna('hc_vacunas', 'fecha_aplicacion')) ? 'fecha_aplicacion' : 'id';
  const vacunas = porClave(await lista('hc_vacunas', `SELECT * FROM hc_vacunas WHERE historia_clinica_id IN (:h) ORDER BY ${fVac} DESC`, r), 'historia_clinica_id');

  // Consultas: solo cerradas y no borradas (los borradores y la papelera nunca salen en el PDF)
  const w = ['historia_clinica_id IN (:h)'];
  if (await hayColumna('hc_consultas', 'deleted_at')) w.push('deleted_at IS NULL');
  if (await hayColumna('hc_consultas', 'estado')) w.push("estado = 'cerrada'");
  const fCons = (await hayColumna('hc_consultas', 'fecha_consulta')) ? 'fecha_consulta' : 'created_at';
  const consultas = await lista('hc_consultas', `SELECT * FROM hc_consultas WHERE ${w.join(' AND ')} ORDER BY ${fCons} DESC, id DESC`, r);
  const cIds = consultas.map((c) => Number(c.id));
  const rc = { c: cIds.length ? cIds : [0] };
  const signos = new Map((await lista('hc_signos_vitales', 'SELECT * FROM hc_signos_vitales WHERE consulta_id IN (:c)', rc)).map((s) => [Number(s.consulta_id), s]));
  const conCons = await hayColumna('hc_tratamientos', 'consulta_id');
  const trConsulta = conCons ? porClave(await lista('hc_tratamientos', 'SELECT * FROM hc_tratamientos WHERE consulta_id IN (:c) ORDER BY id', rc), 'consulta_id') : new Map<number, Fila[]>();
  const adendas = porClave(await lista('hc_adendas', 'SELECT * FROM hc_adendas WHERE consulta_id IN (:c) ORDER BY created_at', rc), 'consulta_id');
  const mIds = [...new Set(consultas.map((c) => Number(c.medico_id)).filter((n) => n > 0))];
  const medicos = new Map(
    (mIds.length && (await hayColumna('hc_consultas', 'medico_id')) ? await lista('medicos', 'SELECT id, nombre, apellido FROM medicos WHERE id IN (:m)', { m: mIds }) : []).map((m) => [Number(m.id), m]),
  );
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

import type { DetalleConsultaHistoria, MedConsulta } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { CIE10 } from './cie10';
import { VERSION_CONSULTA, type Quien } from './comun';
import { SQL_CONS, consultaDe } from './consultas';
import { fechaSql } from './util';

/** Una consulta con la anterior (para comparar), su medicación, adendas y cita; y los buscadores de CIE-10, medicamentos y citas. */
const V = 'deleted_at IS NULL';
export async function consulta(q: Quien, id: number): Promise<DetalleConsultaHistoria> {
  const row = await uno<Record<string, unknown>>(`${SQL_CONS} WHERE c.id = :id AND c.${V}`, { id });
  if (!row) throw new HttpError(404, 'Consulta no encontrada.', 'no_encontrada');
  const c = consultaDe(row, q);
  const [prev, tr, ad, cita, ver] = await Promise.all([
    uno<Record<string, unknown>>(`${SQL_CONS} WHERE c.historia_clinica_id = :hid AND c.${V} AND c.estado = 'cerrada' AND c.id <> :id
       AND (c.fecha_consulta < :f::timestamp OR (c.fecha_consulta = :f::timestamp AND c.id < :id)) ORDER BY c.fecha_consulta DESC, c.id DESC LIMIT 1`,
      { hid: c.historia_clinica_id, id, f: c.fecha_consulta }),
    sel<MedConsulta & { id: number }>(`SELECT id, medicamento_id, medicamento, principio_activo, dosis, via, frecuencia, duracion, indicaciones
                                         FROM clinico.hc_tratamientos WHERE consulta_id = :id AND ${V} ORDER BY id`, { id }),
    sel<{ id: number; texto: string; autor_nombre: string | null; created_at: string }>(
      `SELECT id, texto, autor_nombre, ${fechaSql('creado_en')} AS created_at FROM clinico.hc_adendas WHERE consulta_id = :id AND ${V} ORDER BY creado_en`, { id }),
    c.cita_id ? uno<{ id: number; fecha: string; estado: string; estudio: string | null }>(
      `SELECT id, ${fechaSql('fecha')} AS fecha, estado, estudio FROM agenda.citas WHERE id = :ci`, { ci: c.cita_id }) : null,
    uno<{ v: string }>(`SELECT ${VERSION_CONSULTA} AS v FROM clinico.hc_consultas WHERE id = :id`, { id }),
  ]);
  return {
    consulta: c, anterior: prev ? consultaDe(prev, q) : null,
    tratamientos: tr.map((t) => ({ ...t, id: Number(t.id), medicamento_id: t.medicamento_id ? Number(t.medicamento_id) : null })),
    adendas: ad.map((a) => ({ ...a, id: Number(a.id) })), cita: cita ? { ...cita, id: Number(cita.id) } : null, version: ver?.v ?? '',
  };
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const esc = (s: string) => s.replace(/[\\%_]/g, '\\$&');

/** CIE-10: primero los diagnósticos ya usados en el centro (por frecuencia), luego el catálogo por puntaje. */
export async function cie10(texto: string, lim = 12) {
  const qx = texto.trim();
  const nq = norm(qx);
  if (!nq) return [];
  const out: { codigo: string; nombre: string; veces: number; fuente: 'centro' | 'cie10' }[] = [];
  const vistos = new Set<string>();
  for (const r of await sel<{ c: string | null; n: string; veces: number }>(
    `SELECT diagnostico_cie10 AS c, diagnostico_nombre AS n, count(*) AS veces FROM clinico.hc_consultas
      WHERE ${V} AND coalesce(diagnostico_nombre,'') <> '' AND (diagnostico_cie10 ILIKE :pre OR sistema.sin_tildes(diagnostico_nombre) LIKE sistema.sin_tildes(:like))
      GROUP BY 1, 2 ORDER BY veces DESC LIMIT 6`, { pre: `${esc(qx)}%`, like: `%${esc(qx)}%` })) {
    const k = `${String(r.c ?? '').toUpperCase()}|${norm(r.n)}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push({ codigo: String(r.c ?? ''), nombre: r.n, veces: Number(r.veces), fuente: 'centro' });
  }
  const pal = nq.split(/\s+/).filter(Boolean);
  const pts: [number, string, string][] = [];
  for (const [cod, nom] of Object.entries(CIE10)) {
    const nn = norm(nom);
    const nc = norm(cod);
    const p = nc === nq ? 100 : nc.startsWith(nq) ? 80 : nn.startsWith(nq) ? 60 : nn.includes(nq) ? 40 : pal.every((w) => nn.includes(w)) ? 25 : 0;
    if (p) pts.push([p, cod, nom]);
  }
  pts.sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1]));
  for (const [, cod, nom] of pts) {
    if (out.length >= lim) break;
    const k = `${cod.toUpperCase()}|${norm(nom)}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push({ codigo: cod, nombre: nom, veces: 0, fuente: 'cie10' });
  }
  return out.slice(0, lim);
}

/** Medicamentos activos del catálogo (con su posología usual). */
export async function meds(texto: string) {
  const qx = texto.trim();
  if ([...qx].length < 2) return [];
  return (await sel<Record<string, unknown>>(
    `SELECT id, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, dosis_usual, es_controlado, via_usual, frecuencia_usual, duracion_usual
       FROM documentos.medicamentos
      WHERE activo AND ${V} AND (sistema.sin_tildes(nombre_comercial) LIKE sistema.sin_tildes(:like) OR sistema.sin_tildes(principio_activo) LIKE sistema.sin_tildes(:like))
      ORDER BY (nombre_comercial ILIKE :pre) DESC, nombre_comercial LIMIT 10`, { like: `%${esc(qx)}%`, pre: `${esc(qx)}%` }))
    .map((m) => ({ ...m, id: Number(m.id), es_controlado: !!m.es_controlado }));
}

/** Citas del paciente cercanas a hoy (−7 / +2 días), para vincular la consulta. */
export async function citasPaciente(pid: number) {
  if (!pid) return [];
  return (await sel<Record<string, unknown>>(
    `SELECT ci.id, ${fechaSql('ci.fecha')} AS fecha, ci.estado, ci.estudio, concat_ws(' ', m.nombre, m.apellido) AS medico, ci.medico_id,
            (SELECT co.id FROM clinico.hc_consultas co WHERE co.cita_id = ci.id AND co.${V} ORDER BY co.id LIMIT 1) AS consulta_id
       FROM agenda.citas ci LEFT JOIN clinico.medicos m ON m.id = ci.medico_id
      WHERE ci.paciente_id = :pid AND ci.${V} AND ci.fecha BETWEEN current_date - 7 AND current_date + 3 AND ci.estado <> 'cancelada'
      ORDER BY abs(extract(epoch FROM ci.fecha - now())) LIMIT 8`, { pid }))
    .map((c) => ({ ...c, id: Number(c.id), medico_id: c.medico_id ? Number(c.medico_id) : null, consulta_id: c.consulta_id ? Number(c.consulta_id) : null }));
}

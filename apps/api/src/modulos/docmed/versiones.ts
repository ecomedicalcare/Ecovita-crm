import type { ContenidoDoc, VersionDoc } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { err, titulo } from './comun';
import { medsDe } from './leer';
import { signosLeer } from './util';

/**
 * Versiones anteriores de una receta u orden (auditoría, Nivel 4): antes de corregirla se guarda entera como estaba, en
 * la misma transacción, porque el paciente puede tener ya esa hoja impresa. Una versión guardada no se cambia (migración 191).
 */
const SQL = `SELECT i.estado, i.paciente_id::int, i.medico_ref_id::int, i.fecha_emision::text AS fecha, coalesce(i.cuerpo, '') AS cuerpo, i.diagnostico, i.signos,
    (SELECT trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')) FROM clinico.pacientes p WHERE p.id = i.paciente_id) AS paciente,
    (SELECT trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) FROM clinico.medicos m WHERE m.id = i.medico_ref_id) AS medico,
    (SELECT m.sexo FROM clinico.medicos m WHERE m.id = i.medico_ref_id) AS msexo
  FROM documentos.indicaciones i WHERE i.id = :id AND i.deleted_at IS NULL`;

export async function contenidoDe(id: number, c?: Cliente, candado = false): Promise<ContenidoDoc> {
  const r = await uno<Record<string, unknown>>(`${SQL}${candado ? ' FOR UPDATE OF i' : ''}`, { id }, c);
  if (!r) throw err('Documento no encontrado.', 404, 'no_encontrado');
  // Alguien pudo anularlo entre abrir la ventana y guardar
  if (candado && r.estado === 'anulada') throw err('No se puede editar un documento anulado.');
  return { paciente_id: Number(r.paciente_id), paciente: String(r.paciente ?? ''), medico_id: r.medico_ref_id == null ? null : Number(r.medico_ref_id),
    medico: r.medico ? `${titulo(r.msexo)} ${r.medico}` : '', fecha_emision: String(r.fecha ?? ''), cuerpo: String(r.cuerpo), diagnostico: (r.diagnostico as string) || null,
    signos: signosLeer(r.signos), medicamentos: (await medsDe([id], c)).get(id) ?? [] };
}

/** Guarda `antes` si la corrección cambió algo; guardar sin tocar nada no crea una versión. */
export async function guardarVersion(c: Cliente, id: number, antes: ContenidoDoc, uid: number): Promise<number | null> {
  if (JSON.stringify(await contenidoDe(id, c)) === JSON.stringify(antes)) return null;
  const n = Number((await uno<{ n: number }>('SELECT coalesce(max(version), 0)::int + 1 AS n FROM documentos.indicacion_versiones WHERE indicacion_id = :id', { id }, c))!.n);
  await ej('INSERT INTO documentos.indicacion_versiones (indicacion_id, version, contenido, creado_por) VALUES (:id, :n, (:x)::jsonb, :uid)', { id, n, x: JSON.stringify(antes), uid }, c);
  return n;
}

export async function versiones(id: number): Promise<{ rows: VersionDoc[] }> {
  await contenidoDe(id);
  const rows = await sel<VersionDoc>(`SELECT v.version, v.contenido, to_char(v.creado_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH12:MI AM') AS corregida, u.nombre AS por
    FROM documentos.indicacion_versiones v LEFT JOIN seguridad.usuarios u ON u.id = v.creado_por WHERE v.indicacion_id = :id ORDER BY v.version DESC`, { id });
  return { rows };
}

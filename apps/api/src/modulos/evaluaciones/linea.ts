import { quitarEtiquetas, type ArchivoLinea, type EvalLinea, type LineaTiempoEval, type NotaLinea } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { CLINICOS, DIAS_REST, err, nOrNull, s } from './comun';
import { clasificar } from './clasificar';
import { umbrales } from './firma';

/**
 * linea_tiempo (RONDA 43): el paciente, todas sus evaluaciones (más reciente primero) y, de cada una, sus notas de
 * evolución y sus estudios. De los estudios solo viaja el nombre, el tipo y la fecha: el archivo se abre por su ruta con sesión.
 */
const corto = (t: unknown, n = 220) => {
  const x = quitarEtiquetas(s(t), ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x;
};

export async function lineaTiempo(pid0: number, evalId: number): Promise<LineaTiempoEval> {
  let pid = pid0;
  if (pid <= 0 && evalId > 0) pid = Number((await uno<{ p: number }>(`SELECT paciente_id::int AS p FROM clinico.evaluaciones WHERE id = :id`, { id: evalId }))?.p) || 0;
  if (pid <= 0) throw err('Paciente no indicado.');
  const pac = await uno<Record<string, unknown>>(`SELECT id::int, nombre, coalesce(apellido, '') AS apellido, coalesce(cedula, '') AS cedula, coalesce(pasaporte, '') AS pasaporte,
      coalesce(sexo, '') AS sexo, CASE WHEN fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(fecha_nacimiento))::int END AS edad,
      coalesce(telefono, '') AS telefono, coalesce(email, '') AS email FROM clinico.pacientes WHERE id = :id`, { id: pid });
  if (!pac) throw err('Paciente no encontrado.', 404, 'no_encontrado');

  const rows = await sel<Record<string, unknown>>(`SELECT e.id::int, e.codigo, e.estado, to_char(e.creado_en, 'YYYY-MM-DD HH24:MI:SS') AS creado, e.dias_vigencia, e.fecha_vencimiento::text AS fv, ${DIAS_REST} AS dr,
      e.observaciones_medicas, e.impresion_clinica, e.aptitud, ${CLINICOS},
      nullif(trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')), '') AS medico, m.sexo AS msexo, coalesce(nullif(emp.nombre_comercial, ''), emp.nombre) AS empresa,
      (SELECT ld.id::int FROM documentos.medico_legales ld WHERE ld.evaluacion_id = e.id AND ld.deleted_at IS NULL ORDER BY ld.id DESC LIMIT 1) AS doc_id
    FROM clinico.evaluaciones e LEFT JOIN clinico.medicos m ON m.id = e.medico_firma_id LEFT JOIN ocupacional.empresas emp ON emp.id = e.empresa_id
    WHERE e.paciente_id = :pid AND e.deleted_at IS NULL ORDER BY e.creado_en DESC, e.id DESC LIMIT 60`, { pid });
  const evals = new Map<number, EvalLinea>(), u = await umbrales();
  for (const r of rows) {
    evals.set(Number(r.id), {
      id: Number(r.id), codigo: s(r.codigo), estado: s(r.estado) as EvalLinea['estado'], creado: s(r.creado), dias_vigencia: nOrNull(r.dias_vigencia),
      fecha_vencimiento: (r.fv as string) ?? null, dias_restantes: nOrNull(r.dr), empresa: (r.empresa as string) ?? null, medico: (r.medico as string) ?? null,
      medico_sexo: (r.msexo as string) ?? null, clasificacion: clasificar(r, u), doc_id: nOrNull(r.doc_id),
      conclusion: corto(s(r.impresion_clinica) || r.observaciones_medicas), aptitud: s(r.aptitud), notas: [], archivos: [],
    });
  }
  const ids = [...evals.keys()];
  if (ids.length) {
    const notas = await sel<Record<string, unknown>>(`SELECT n.id::int, n.codigo, n.evaluacion_id::int, n.fecha_nota::text AS fecha, coalesce(n.estado, '') AS estado,
        coalesce(n.estado_evolucion, '') AS evo, n.analisis, nullif(trim(coalesce(mf.nombre, '') || ' ' || coalesce(mf.apellido, '')), '') AS medico, mf.sexo AS msexo
      FROM clinico.notas_evolucion n LEFT JOIN clinico.medicos mf ON mf.id = n.medico_firma_id
      WHERE n.evaluacion_id = ANY(:ids) AND n.deleted_at IS NULL ORDER BY n.fecha_nota DESC NULLS LAST, n.id DESC`, { ids });
    for (const n of notas) {
      evals.get(Number(n.evaluacion_id))?.notas.push({ id: Number(n.id), codigo: s(n.codigo), evaluacion_id: Number(n.evaluacion_id), fecha: (n.fecha as string) ?? null,
        estado: s(n.estado), evolucion: s(n.evo), analisis: corto(n.analisis, 160), medico: (n.medico as string) ?? null, medico_sexo: (n.msexo as string) ?? null } satisfies NotaLinea);
    }
    // Estudios de la evaluación y los adjuntos viejos de sus notas (evArchivosFeed con notas)
    const arch = await sel<Record<string, unknown>>(`SELECT a.id::int, a.evaluacion_id::int, coalesce(nullif(a.nombre_mostrar, ''), a.nombre_archivo, 'Archivo') AS nombre,
        lower(coalesce(a.extension, '')) AS ext, coalesce(a.categoria, '') AS categoria, to_char(a.creado_en, 'YYYY-MM-DD HH24:MI:SS') AS fecha
      FROM clinico.evaluacion_archivos a WHERE a.evaluacion_id = ANY(:ids) AND a.deleted_at IS NULL ORDER BY a.creado_en DESC, a.id DESC`, { ids });
    for (const a of arch) {
      evals.get(Number(a.evaluacion_id))?.archivos.push({ id: Number(a.id), nombre: s(a.nombre), ext: s(a.ext), categoria: s(a.categoria), fecha: (a.fecha as string) ?? null } satisfies ArchivoLinea);
    }
  }
  return {
    paciente: { id: Number(pac.id), nombre: s(pac.nombre), apellido: s(pac.apellido), cedula: s(pac.cedula), pasaporte: s(pac.pasaporte), sexo: s(pac.sexo),
      edad: nOrNull(pac.edad), telefono: s(pac.telefono), email: s(pac.email) },
    evaluaciones: [...evals.values()],
  };
}

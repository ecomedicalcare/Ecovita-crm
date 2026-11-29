import { CATEGORIAS_ARCHIVO, type ArchivoEval } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { guardarArchivo, leerArchivo, responderArchivo } from '@/lib/archivos';
import type { Peticion } from '../acceso/registro';
import { copiaDe } from '../migracion/archivos/fuentes';
import { err, exigir, log, puede, s, type Quien } from './comun';

/**
 * Estudios adjuntos de una evaluación (evaluacion_estudios_archivos del CRM → clinico.evaluacion_archivos). Los que sube
 * Ecognia van a la carpeta privada (legacy_id vacío); los del CRM siguen en su carpeta hasta la copia final y se abren
 * allá (docs/pendientes-produccion.md §3). Ver, subir y borrar quedan en la bitácora.
 */
type Fila = Record<string, unknown>;
const CATS = CATEGORIAS_ARCHIVO.map(([k]) => k);

export async function listar(evalId: number): Promise<ArchivoEval[]> {
  const f = await sel<Fila>(`SELECT id::int, coalesce(nombre_mostrar, nombre_archivo, 'archivo') AS nombre, lower(coalesce(extension, '')) AS ext,
      coalesce(categoria, 'otro') AS categoria, to_char(creado_en, 'YYYY-MM-DD HH24:MI:SS') AS fecha, coalesce(tamano_kb, 0)::int AS kb, legacy_id,
      EXISTS (SELECT 1 FROM sistema.archivos_copiados c WHERE c.tabla = 'clinico.evaluacion_archivos' AND c.columna = 'ruta' AND c.fila_id = a.id AND c.estado = 'copiado') AS copiado
    FROM clinico.evaluacion_archivos a WHERE evaluacion_id = :id AND deleted_at IS NULL ORDER BY creado_en DESC, id DESC`, { id: evalId });
  return f.map((r) => ({ id: Number(r.id), nombre: s(r.nombre), ext: s(r.ext), categoria: s(r.categoria), fecha: (r.fecha as string) ?? null, kb: Number(r.kb) || 0,
    // «crm» = todavía sin copiar a la carpeta de Ecognia (des-1); lo copiado se abre aquí como cualquier otro
    origen: r.legacy_id == null || r.copiado ? 'ecognia' : 'crm', legacyId: r.legacy_id == null ? null : Number(r.legacy_id) }));
}

async function evaluacion(id: number) {
  const e = await uno<Fila>(`SELECT id::int, paciente_id::int AS pid, estado, codigo FROM clinico.evaluaciones WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!e) throw err('Evaluación no encontrada.', 404, 'no_encontrado');
  return e;
}

export async function subir(q: Quien, evalId: number, categoria: string, archivo: File, p: Peticion): Promise<ArchivoEval> {
  exigir(puede(q, 'puede_crear_evaluaciones'), 'No tienes permiso para adjuntar estudios.');
  const e = await evaluacion(evalId);
  if (e.estado === 'anulado') throw err('La evaluación está anulada.', 409, 'anulada');
  const cat = CATS.includes(categoria) ? categoria : 'otro';
  const b = Buffer.from(await archivo.arrayBuffer());
  const g = await guardarArchivo(`evaluaciones/${evalId}`, b);
  const nombre = (archivo.name || `estudio.${g.ext}`).replace(/[\\/<>:"|?*\u0000-\u001f]/g, '_').slice(0, 160);
  const r = await uno<{ id: number }>(`INSERT INTO clinico.evaluacion_archivos (evaluacion_id, paciente_id, categoria, nombre_mostrar, nombre_archivo, ruta, tipo_mime, extension,
      tamano_kb, subido_por, creado_en) VALUES (:e, :p, :c, :n, :f, :r, :m, :x, :kb, :u, now()) RETURNING id::int`,
    { e: evalId, p: e.pid, c: cat, n: nombre, f: g.ruta.split('/').pop(), r: g.ruta, m: g.mime, x: g.ext, kb: Math.ceil(b.length / 1024), u: q.uid });
  await log(q, 'subir_estudio_eval', `Estudio «${nombre}» (${cat}) adjuntado a ${s(e.codigo)}`, p, evalId);
  return { id: r!.id, nombre, ext: g.ext, categoria: cat, fecha: new Date().toISOString().slice(0, 19).replace('T', ' '), kb: Math.ceil(b.length / 1024), origen: 'ecognia', legacyId: null };
}

/** Fila de un archivo de Ecognia (los del CRM no se leen desde aquí). */
export async function filaArchivo(id: number): Promise<{ ruta: string; ext: string; nombre: string; categoria: string; evalId: number; codigo: string }> {
  const a = await uno<Fila>(`SELECT a.ruta, lower(coalesce(a.extension, '')) AS ext, coalesce(a.nombre_mostrar, 'archivo') AS nombre, coalesce(a.categoria, 'otro') AS categoria,
      a.evaluacion_id::int AS eid, a.legacy_id, e.codigo FROM clinico.evaluacion_archivos a JOIN clinico.evaluaciones e ON e.id = a.evaluacion_id
    WHERE a.id = :id AND a.deleted_at IS NULL AND e.deleted_at IS NULL`, { id });
  if (!a) throw err('Archivo no encontrado.', 404, 'no_encontrado');
  const copia = a.legacy_id != null ? await copiaDe('clinico.evaluacion_archivos', 'ruta', id) : null;
  if (a.legacy_id != null && !copia) throw err('Este estudio todavía no se copió del CRM (Migración › Archivos del CRM).', 409, 'archivo_crm');
  return { ruta: copia ?? s(a.ruta), ext: s(a.ext), nombre: s(a.nombre), categoria: s(a.categoria), evalId: Number(a.eid), codigo: s(a.codigo) };
}

export async function ver(q: Quien, id: number, descargar: boolean, p: Peticion): Promise<Response> {
  exigir(puede(q, 'puede_ver_evaluaciones'), 'No tienes permiso para ver estudios.');
  const a = await filaArchivo(id);
  const b = await leerArchivo(a.ruta);
  await log(q, descargar ? 'descargar_estudio_eval' : 'ver_estudio_eval', `Estudio «${a.nombre}» de ${a.codigo}`, p, a.evalId);
  return responderArchivo(b, a.ext, a.nombre, descargar);
}

export async function eliminar(q: Quien, id: number, p: Peticion): Promise<{ ok: true }> {
  exigir(puede(q, 'puede_crear_evaluaciones'), 'No tienes permiso para quitar estudios.');
  const a = await uno<Fila>(`UPDATE clinico.evaluacion_archivos SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Quitado desde la evaluación'
    WHERE id = :id AND deleted_at IS NULL RETURNING evaluacion_id::int AS eid, coalesce(nombre_mostrar, 'archivo') AS nombre`, { id, u: q.uid });
  if (!a) throw err('Archivo no encontrado.', 404, 'no_encontrado');
  await log(q, 'quitar_estudio_eval', `Estudio «${s(a.nombre)}» enviado a la papelera`, p, Number(a.eid));
  return { ok: true };
}

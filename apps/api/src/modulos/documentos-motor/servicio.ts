import { guardarPlantillaDocSchema, idPlantillaDocSchema, plantillaDocSchema, TIPOS_DOC, type PlantillaDocFila, type TipoDocumento } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * doc-1 (docs/propuesta-doc1.md, E2–E3): plantillas del motor de documentos por bloques. En doc-1 solo las ve y cambia
 * el superadministrador (página de prueba en Plantillas); en doc-2 pasan al permiso de cada familia. Una publicada no se
 * edita: guardarla crea la versión siguiente en borrador. Cada cambio queda en la bitácora con lo de antes y lo nuevo.
 */
export type Quien = { uid: number };
const COLS = `p.id::int, p.tipo, p.idioma, p.nombre, p.version, p.estado, p.contenido, p.actualizado_en, coalesce(nullif(u.nombre, ''), u.usuario) AS actualizado_por`;
const DESDE = `FROM documentos.plantillas p LEFT JOIN seguridad.usuarios u ON u.id = p.actualizado_por`;
const log = (q: Quien, accion: string, desc: string, p: Peticion, ref: number, antes?: unknown, nuevos?: unknown) =>
  registrarLog(q.uid, accion, 'documentos', desc, p, { referencia: ref, antes, nuevos });

function validar<T>(r: { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } }): T {
  if (r.success) return r.data;
  const i = r.error.issues[0];
  throw new HttpError(422, i?.message ?? 'Datos no válidos.', String(i?.path?.[0] ?? 'contenido'));
}

/** Lee una fila y vuelve a validar su contenido (si alguien tocó la base a mano, no se dibuja nada raro). */
function fila(r: Record<string, unknown>): PlantillaDocFila {
  const c = plantillaDocSchema.safeParse(r.contenido);
  if (!c.success) throw new HttpError(500, 'La plantilla guardada no tiene un formato válido.', 'contenido');
  return { ...(r as unknown as PlantillaDocFila), contenido: c.data };
}

export async function listar(s: URLSearchParams) {
  const t = s.get('tipo') ?? '';
  const tipo: TipoDocumento | null = (TIPOS_DOC as readonly string[]).includes(t) ? (t as TipoDocumento) : null;
  const rows = await sel(`SELECT ${COLS} ${DESDE} WHERE p.deleted_at IS NULL AND p.tipo <> 'correo' AND (:tipo::text IS NULL OR p.tipo = :tipo)
    ORDER BY p.tipo, p.idioma, p.version DESC LIMIT 200`, { tipo });
  return { rows: rows.map(fila) };
}

export async function obtener(id: number) {
  const r = await uno(`SELECT ${COLS} ${DESDE} WHERE p.id = :id AND p.deleted_at IS NULL AND p.tipo <> 'correo'`, { id });
  if (!r) throw new HttpError(404, 'La plantilla ya no existe.', 'no_encontrado');
  return fila(r);
}

export async function guardar(q: Quien, i: unknown, p: Peticion) {
  const d = validar(guardarPlantillaDocSchema.safeParse(i));
  const contenido = JSON.stringify(d.contenido);
  if (d.id) {
    const antes = await obtener(d.id);
    if (antes.tipo !== d.tipo) throw new HttpError(422, 'No se puede cambiar el tipo de una plantilla.', 'tipo');
    if (antes.estado === 'borrador') {
      await ej(`UPDATE documentos.plantillas SET nombre = :nombre, idioma = :idioma, contenido = :c::jsonb, actualizado_por = :u WHERE id = :id`,
        { nombre: d.nombre, idioma: d.idioma, c: contenido, u: q.uid, id: d.id });
      await log(q, 'editar_plantilla_doc', `Plantilla #${d.id} «${d.nombre}» (${d.tipo}, v${antes.version})`, p, d.id, antes.contenido, d.contenido);
      return { ok: true as const, plantilla: await obtener(d.id), msg: 'Borrador guardado.' };
    }
  }
  const sig = await uno<{ v: number }>(`SELECT coalesce(max(version), 0) + 1 AS v FROM documentos.plantillas WHERE tipo = :tipo AND idioma = :idioma AND deleted_at IS NULL`,
    { tipo: d.tipo, idioma: d.idioma });
  const nuevo = await uno<{ id: number }>(`INSERT INTO documentos.plantillas (tipo, idioma, nombre, version, contenido, creado_por, actualizado_por)
    VALUES (:tipo, :idioma, :nombre, :v, :c::jsonb, :u, :u) RETURNING id::int`, { tipo: d.tipo, idioma: d.idioma, nombre: d.nombre, v: sig?.v ?? 1, c: contenido, u: q.uid });
  const id = nuevo!.id;
  await log(q, 'crear_plantilla_doc', `Plantilla #${id} «${d.nombre}» (${d.tipo}, v${sig?.v ?? 1}, borrador)`, p, id, undefined, d.contenido);
  return { ok: true as const, plantilla: await obtener(id), msg: d.id ? 'Se creó una versión nueva en borrador.' : 'Plantilla creada en borrador.' };
}

/** Publicar: la que estaba publicada del mismo tipo e idioma vuelve a borrador (solo una publicada a la vez). */
export async function publicar(q: Quien, i: unknown, p: Peticion) {
  const { id } = validar(idPlantillaDocSchema.safeParse(i));
  const pl = await obtener(id);
  await tx(async (c) => {
    await ej(`UPDATE documentos.plantillas SET estado = 'borrador', actualizado_por = :u WHERE tipo = :tipo AND idioma = :idioma AND estado = 'publicada'
      AND coalesce(empresa_id, 0) = 0 AND deleted_at IS NULL AND id <> :id`, { tipo: pl.tipo, idioma: pl.idioma, id, u: q.uid }, c);
    await ej(`UPDATE documentos.plantillas SET estado = 'publicada', actualizado_por = :u WHERE id = :id`, { id, u: q.uid }, c);
  });
  await log(q, 'publicar_plantilla_doc', `Plantilla #${id} «${pl.nombre}» (${pl.tipo}, v${pl.version}) publicada`, p, id);
  return { ok: true as const, plantilla: await obtener(id), msg: 'Plantilla publicada.' };
}

export async function eliminar(q: Quien, i: unknown, p: Peticion) {
  const { id } = validar(idPlantillaDocSchema.safeParse(i));
  const pl = await obtener(id);
  if (pl.estado === 'publicada') throw new HttpError(409, 'Publique otra versión antes de borrar la que está en uso.', 'publicada');
  await ej(`UPDATE documentos.plantillas SET deleted_at = now(), actualizado_por = :u WHERE id = :id`, { id, u: q.uid });
  await log(q, 'eliminar_plantilla_doc', `Plantilla #${id} «${pl.nombre}» (${pl.tipo}, v${pl.version}) a la papelera`, p, id, pl.contenido);
  return { ok: true as const, msg: 'Plantilla borrada.' };
}

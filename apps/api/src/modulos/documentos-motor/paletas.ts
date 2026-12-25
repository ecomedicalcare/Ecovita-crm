import { estiloPiezaSchema, idPlantillaDocSchema, paletaSchema, type PaletaDoc } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import type { Quien } from './servicio';

/**
 * pl-pacs3 (Carlos, 22-dic-2026: «Para todo el centro»): estilos de pieza guardados con nombre, una sola lista para
 * todas las hojas. Guardar con un nombre que ya existe lo reemplaza; cada cambio queda en la bitácora.
 */
const COLS = `p.id::int, p.nombre, p.estilo, p.actualizado_en, coalesce(nullif(u.nombre, ''), u.usuario) AS actualizado_por`;
const DESDE = `FROM documentos.paletas p LEFT JOIN seguridad.usuarios u ON u.id = p.actualizado_por`;
const log = (q: Quien, accion: string, desc: string, p: Peticion, ref: number, antes?: unknown, nuevos?: unknown) =>
  registrarLog(q.uid, accion, 'documentos', desc, p, { referencia: ref, antes, nuevos });

/** Una fila con su estilo validado; si alguien tocó la base a mano y no cumple, se deja fuera. */
const fila = (r: Record<string, unknown>): PaletaDoc | null => {
  const e = estiloPiezaSchema.safeParse(r.estilo);
  return e.success ? { ...(r as unknown as PaletaDoc), estilo: e.data } : null;
};

export async function listarPaletas() {
  const rows = await sel(`SELECT ${COLS} ${DESDE} WHERE p.deleted_at IS NULL ORDER BY lower(p.nombre) LIMIT 200`);
  return { rows: rows.map(fila).filter((x): x is PaletaDoc => !!x) };
}

async function obtenerPaleta(id: number) {
  const r = await uno(`SELECT ${COLS} ${DESDE} WHERE p.id = :id AND p.deleted_at IS NULL`, { id });
  const f = r && fila(r);
  if (!f) throw new HttpError(404, 'La paleta ya no existe.', 'no_encontrado');
  return f;
}

export async function guardarPaleta(q: Quien, i: unknown, p: Peticion) {
  const r = paletaSchema.safeParse(i);
  if (!r.success) {
    const x = r.error.issues[0];
    if (x?.code === 'unrecognized_keys') throw new HttpError(422, 'Datos no válidos.', 'datos');
    throw new HttpError(422, x?.message ?? 'Datos no válidos.', String(x?.path?.[0] ?? 'estilo'));
  }
  const d = r.data, estilo = JSON.stringify(d.estilo);
  // La fila cruda, sin validar: así guardar con ese nombre también repara una paleta que alguien dañó a mano.
  const misma = await uno<{ id: number; estilo: unknown }>(`SELECT id::int, estilo FROM documentos.paletas WHERE lower(nombre) = lower(:n) AND deleted_at IS NULL`, { n: d.nombre });
  if (misma) {
    await ej(`UPDATE documentos.paletas SET nombre = :n, estilo = :e::jsonb, actualizado_por = :u, actualizado_en = now() WHERE id = :id`, { n: d.nombre, e: estilo, u: q.uid, id: misma.id })
      .catch(duplicada);
    await log(q, 'editar_paleta_doc', `Paleta #${misma.id} «${d.nombre}»`, p, misma.id, misma.estilo, d.estilo);
    return { ok: true as const, paleta: await obtenerPaleta(misma.id), msg: `Paleta «${d.nombre}» actualizada.` };
  }
  const n = await uno<{ id: number }>(`INSERT INTO documentos.paletas (nombre, estilo, creado_por, actualizado_por) VALUES (:n, :e::jsonb, :u, :u) RETURNING id::int`,
    { n: d.nombre, e: estilo, u: q.uid }).catch(duplicada);
  await log(q, 'crear_paleta_doc', `Paleta #${n!.id} «${d.nombre}»`, p, n!.id, undefined, d.estilo);
  return { ok: true as const, paleta: await obtenerPaleta(n!.id), msg: `Paleta «${d.nombre}» guardada.` };
}

function duplicada(e: unknown): never {
  if ((e as { code?: string })?.code === '23505') throw new HttpError(409, 'Ya hay otra paleta con ese nombre.', 'nombre');
  throw e;
}

export async function borrarPaleta(q: Quien, i: unknown, p: Peticion) {
  const r = idPlantillaDocSchema.safeParse(i);
  if (!r.success) throw new HttpError(422, 'Falta la paleta.', 'id');
  const antes = await obtenerPaleta(r.data.id);
  await ej(`UPDATE documentos.paletas SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id: r.data.id, u: q.uid });
  await log(q, 'eliminar_paleta_doc', `Paleta #${r.data.id} «${antes.nombre}» borrada`, p, r.data.id, antes.estilo);
  return { ok: true as const, msg: `Paleta «${antes.nombre}» borrada.` };
}

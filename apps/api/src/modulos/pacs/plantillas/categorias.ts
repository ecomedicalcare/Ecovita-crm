import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id as idDe, log, puede, s, texto, type Entrada, type Quien } from '../comun';
import { modalidadOk } from './lista';

/**
 * Categorías de plantillas por modalidad (crear/renombrar/eliminar_categoria_pacs y clasificar_estudio del CRM). Se
 * clasifica el tipo de estudio y sus plantillas lo siguen; eliminar una categoría deja sus estudios «Sin categoría».
 */
type F = Record<string, unknown>;
const P = 'puede_editar_pacs';
const color = (v: unknown) => (/^#[0-9a-f]{6}$/i.test(s(v)) ? s(v).toLowerCase() : '#0891b2');
const nombre = (v: unknown) => { const n = texto(v, 60).replace(/<[^>]*>/g, ''); if (!n) throw err('Escribe el nombre de la categoría.'); return n; };

export async function guardarCategoria(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para editar plantillas.');
  const id = idDe(i.id), n = nombre(i.nombre), c = color(i.color);
  if (id) {
    const cat = await uno<F>('SELECT modalidad, nombre FROM pacs.plantillas_categorias WHERE id = :id AND deleted_at IS NULL', { id });
    if (!cat) throw err('La categoría ya no existe.', 404, 'no_encontrado');
    if (await uno('SELECT 1 FROM pacs.plantillas_categorias WHERE modalidad = :m AND lower(nombre) = lower(:n) AND id <> :id AND deleted_at IS NULL', { m: cat.modalidad, n, id }))
      throw err('Ya existe una categoría con ese nombre.', 409, 'duplicado');
    await ej('UPDATE pacs.plantillas_categorias SET nombre = :n, color = :c WHERE id = :id', { n, c, id });
    await log(q, 'pacs_categoria_renombrar', `Categoría de plantillas «${s(cat.nombre)}» → «${n}» (${s(cat.modalidad)})`, p, id);
    return { ok: true, msg: 'Categoría guardada.', id };
  }
  const m = modalidadOk(i.modalidad);
  if (await uno('SELECT 1 FROM pacs.plantillas_categorias WHERE modalidad = :m AND lower(nombre) = lower(:n) AND deleted_at IS NULL', { m, n })) throw err('Ya existe una categoría con ese nombre.', 409, 'duplicado');
  const r = await uno<{ id: number }>('INSERT INTO pacs.plantillas_categorias (modalidad, nombre, color, creado_por, creado_en) VALUES (:m, :n, :c, :u, now()) RETURNING id::int', { m, n, c, u: q.uid });
  await log(q, 'pacs_categoria_nueva', `Categoría de plantillas «${n}» (${m}) creada`, p, Number(r?.id));
  return { ok: true, msg: `Categoría «${n}» creada.`, id: Number(r?.id) };
}

export async function eliminarCategoria(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para editar plantillas.');
  const id = idDe(i.id);
  const cat = await tx(async (c) => {
    const x = await uno<F>('UPDATE pacs.plantillas_categorias SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL RETURNING modalidad, nombre', { u: q.uid, id }, c);
    if (!x) throw err('La categoría ya no existe.', 404, 'no_encontrado');
    await ej('UPDATE pacs.tipo_categoria SET deleted_at = now(), deleted_by = :u WHERE categoria_id = :id AND deleted_at IS NULL', { u: q.uid, id }, c);
    return x;
  });
  await log(q, 'pacs_categoria_eliminar', `Categoría de plantillas «${s(cat.nombre)}» (${s(cat.modalidad)}) eliminada`, p, id);
  return { ok: true, msg: `Categoría «${s(cat.nombre)}» eliminada. Sus estudios quedaron sin categoría.` };
}

/** Un tipo de estudio a una categoría de su modalidad (0 = sin categoría). */
export async function clasificarEstudio(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para editar plantillas.');
  const m = modalidadOk(i.modalidad), t = texto(i.tipo_estudio, 150), cid = idDe(i.categoria_id);
  if (!t) throw err('Datos incompletos.');
  let cat: F | undefined;
  if (cid) { cat = await uno<F>('SELECT nombre FROM pacs.plantillas_categorias WHERE id = :id AND modalidad = :m AND deleted_at IS NULL', { id: cid, m }); if (!cat) throw err('Esa categoría no existe o no es de esta modalidad.'); }
  if (cid) await ej(`INSERT INTO pacs.tipo_categoria (modalidad, tipo_estudio, categoria_id) VALUES (:m, :t, :c)
    ON CONFLICT (modalidad, tipo_estudio) DO UPDATE SET categoria_id = :c, deleted_at = NULL, deleted_by = NULL`, { m, t, c: cid });
  else await ej('UPDATE pacs.tipo_categoria SET deleted_at = now(), deleted_by = :u WHERE modalidad = :m AND tipo_estudio = :t AND deleted_at IS NULL', { u: q.uid, m, t });
  const msg = cat ? `«${t}» ahora está en ${s(cat.nombre)}.` : `«${t}» quedó sin categoría.`;
  await log(q, 'pacs_clasificar_estudio', `${m} · ${msg}`, p);
  return { ok: true, msg };
}

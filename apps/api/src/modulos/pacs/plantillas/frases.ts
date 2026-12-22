import { fraseSchema, type FrasePacs, type ModalidadPacs, type SeccionInforme } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id as idDe, log, puede, s, type Entrada, type Quien } from '../comun';
import { htmlSeguro } from '../informe/html';

/**
 * inf-4 · frases rápidas del informe (pacs.frases, migración 133). Las lee quien informa (se abren con «/» en la hoja);
 * crearlas, cambiarlas y borrarlas pide puede_editar_pacs, como las plantillas. El HTML se limpia como el del informe.
 */
type F = Record<string, unknown>;
const aFrase = (r: F): FrasePacs => ({ id: Number(r.id), atajo: s(r.atajo), titulo: s(r.titulo), html: htmlSeguro(r.html),
  modalidad: (r.modalidad as ModalidadPacs | null) ?? null, seccion: (r.seccion as SeccionInforme | null) ?? null, activa: !!r.activa, orden: Number(r.orden) });

export async function listaFrases(): Promise<FrasePacs[]> {
  const r = await sel<F>(`SELECT id::int, atajo, titulo, html, modalidad, seccion, activa, orden FROM pacs.frases WHERE deleted_at IS NULL
    ORDER BY orden, atajo`);
  return r.map(aFrase);
}

export async function guardarFrase(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para editar frases.');
  const r = fraseSchema.safeParse(i);
  if (!r.success) throw err(r.error.issues[0]?.message ?? 'Datos inválidos.');
  const f = r.data, fid = idDe(f.frase_id);
  const v = { atajo: f.atajo, titulo: f.titulo, html: htmlSeguro(f.html), m: f.modalidad, sec: f.seccion, act: f.activa };
  const choca = await uno(`SELECT 1 FROM pacs.frases WHERE deleted_at IS NULL AND lower(atajo) = lower(:atajo) AND coalesce(modalidad, '') = coalesce(:m, '')
    AND coalesce(seccion, '') = coalesce(:sec, '') AND id <> :id`, { ...v, id: fid });
  if (choca) throw err(`Ya hay una frase «/${f.atajo}» para esa modalidad y sección.`, 409, 'atajo');
  let nuevo = fid;
  if (fid) {
    if (!(await ej(`UPDATE pacs.frases SET atajo = :atajo, titulo = :titulo, html = :html, modalidad = :m, seccion = :sec, activa = :act
      WHERE id = :id AND deleted_at IS NULL`, { ...v, id: fid }))) throw err('Frase no encontrada.', 404, 'no_encontrado');
  } else {
    const n = await uno<{ id: number }>(`INSERT INTO pacs.frases (atajo, titulo, html, modalidad, seccion, activa, creado_por, orden)
      VALUES (:atajo, :titulo, :html, :m, :sec, :act, :u, (SELECT coalesce(max(orden), 0) + 1 FROM pacs.frases WHERE deleted_at IS NULL)) RETURNING id::int`, { ...v, u: q.uid });
    nuevo = Number(n?.id);
  }
  await log(q, fid ? 'pacs_frase_editar' : 'pacs_frase_crear', `Frase del informe «/${f.atajo}» ${fid ? 'actualizada' : 'creada'}`, p, nuevo);
  return { ok: true, msg: fid ? 'Frase actualizada.' : 'Frase creada.', id: nuevo };
}

export async function borrarFrase(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para editar frases.');
  const r = await uno<F>('UPDATE pacs.frases SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL RETURNING atajo', { id: idDe(i.frase_id), u: q.uid });
  if (!r) throw err('Frase no encontrada.', 404, 'no_encontrado');
  await log(q, 'pacs_frase_borrar', `Frase del informe «/${s(r.atajo)}» borrada`, p, idDe(i.frase_id));
  return { ok: true, msg: 'Frase borrada.' };
}

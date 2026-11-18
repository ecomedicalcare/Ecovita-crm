import sanitizeHtml from 'sanitize-html';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, limpio, log, puede, s, type Quien, type R } from './comun';
import { puntosPlantilla } from './leer';
import { clinicaDl, opcionesDl } from './opciones';
import { marcarTitulosNumerados } from './snapshot';

/**
 * Plantillas (documentos_legales_plantillas.php + acciones get_plantillas, guardar_plantilla, plantilla_orden,
 * toggle_activo_plantilla, eliminar_plantilla). El HTML del editor se sanea como sanitizarHtmlPlantilla del CRM.
 */
const PERMITIDAS = ['h1', 'h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'sub', 'sup', 'ul', 'ol', 'li', 'span', 'blockquote',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'colgroup', 'col'];
const VAL = [/^[#a-z0-9\s.,()%\-'"/]+$/i];
const PROPS = ['font-size', 'font-family', 'font-weight', 'font-style', 'text-decoration', 'color', 'background-color', 'background', 'text-align', 'line-height', 'vertical-align',
  'width', 'min-width', 'max-width', 'height', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-collapse', 'border-color', 'border-width', 'border-style',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right'];
export function sanear(html: string) {
  if (!html.trim()) return '';
  const limpio_ = sanitizeHtml(html.replace(/<span[^>]*class="[^"]*\bql-ui\b[^"]*"[^>]*>\s*<\/span>/g, ''), {
    allowedTags: PERMITIDAS, allowedAttributes: { '*': ['class', 'style'], td: ['class', 'style', 'colspan', 'rowspan'], th: ['class', 'style', 'colspan', 'rowspan'] },
    allowedClasses: { '*': ['ql-*', 'doc-num'] }, allowedStyles: { '*': Object.fromEntries(PROPS.map((p) => [p, VAL])) },
    disallowedTagsMode: 'discard', nonTextTags: ['style', 'script', 'textarea', 'option', 'noscript', 'iframe', 'object'],
    exclusiveFilter: (f) => /url\s*\(|expression|javascript|@import|behavior|binding/i.test(f.attribs.style ?? ''),
  });
  return marcarTitulosNumerados(limpio_.trim());
}
const G = 'puede_gestionar_plantillas_doc';

export async function listaPlantillas(q: Quien) {
  exigir(puede(q, G));
  const r = await sel<R>(`SELECT t.id::int, t.nombre, t.slug, coalesce(t.activo,true) AS activo, coalesce(t.orden,0)::int AS orden, coalesce(t.requiere_lectura,false) AS lectura,
      coalesce(t.palabras_clave,'') AS claves, coalesce(t.descripcion,'') AS descripcion, t.puntos_confirmar,
      (SELECT count(*)::int FROM documentos.medico_legales d WHERE d.template_id = t.id) AS docs
    FROM documentos.medico_legal_plantillas t WHERE t.deleted_at IS NULL ORDER BY t.orden NULLS LAST, t.nombre`);
  const [cl, o] = [await clinicaDl(), await opcionesDl()];
  return { cfg: { clinica: cl, testigo: o.dl_testigo }, plantillas: r.map((x) => ({ id: Number(x.id), nombre: s(x.nombre), slug: s(x.slug), activo: !!x.activo, orden: Number(x.orden), lectura: !!x.lectura,
    claves: s(x.claves), descripcion: s(x.descripcion), puntos: puntosPlantilla(x.puntos_confirmar), docs: Number(x.docs) })) };
}
export async function unaPlantilla(q: Quien, id: number) {
  exigir(puede(q, G));
  const r = await uno<R>(`SELECT id::int, nombre, slug, coalesce(descripcion,'') AS descripcion, coalesce(palabras_clave,'') AS claves, coalesce(requiere_lectura,false) AS lectura,
      coalesce(orden,0)::int AS orden, coalesce(contenido_html,'') AS html, puntos_confirmar FROM documentos.medico_legal_plantillas WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!r) throw err('Plantilla no encontrada.', 404, 'no_encontrado');
  return { id: Number(r.id), nombre: s(r.nombre), slug: s(r.slug), descripcion: s(r.descripcion), claves: s(r.claves), lectura: !!r.lectura, orden: Number(r.orden), html: sanear(s(r.html)), puntos: puntosPlantilla(r.puntos_confirmar) };
}

export async function guardarPlantilla(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, G));
  const id = Number(i.id) || 0, nombre = limpio(i.nombre, 120), slug = s(i.slug).trim(), html = sanear(s(i.contenido_html));
  let orden = Math.max(0, Math.min(999, Math.trunc(Number(i.orden) || 0)));
  const desc = limpio(i.descripcion, 255) || null, pts = puntosPlantilla(Array.isArray(i.puntos) ? i.puntos.join('\n') : i.puntos_confirmar).join('\n') || null;
  const req = !!i.requiere_lectura && i.requiere_lectura !== '0', clave = limpio(i.palabras_clave, 255) || null;
  if (!nombre || !slug || !html) throw err('Nombre, identificador y contenido son requeridos.');
  if (!/^[a-z0-9_-]{2,80}$/.test(slug)) throw err('El identificador solo puede tener letras minúsculas, números, guion bajo (_) y guion (-).');
  if (await uno(`SELECT id FROM documentos.medico_legal_plantillas WHERE slug = :slug AND id <> :id AND deleted_at IS NULL`, { slug, id })) throw err(`Ya existe una plantilla con el identificador «${slug}». Usa otro.`, 409);
  const v = { nombre, slug, html, orden, desc, pts, req, clave };
  if (id > 0) {
    if (!(await uno(`SELECT id FROM documentos.medico_legal_plantillas WHERE id = :id AND deleted_at IS NULL`, { id }))) throw err('Plantilla no encontrada.', 404);
    await ej(`UPDATE documentos.medico_legal_plantillas SET nombre = :nombre, slug = :slug, contenido_html = :html, orden = :orden, descripcion = :desc, puntos_confirmar = :pts,
      requiere_lectura = :req, palabras_clave = :clave, version = (CASE WHEN version ~ '^\d+$' THEN version::int + 1 ELSE 2 END)::text, actualizado_en = now() WHERE id = :id`, { ...v, id });
    await log(q, 'guardar_plantilla', `Plantilla #${id} «${nombre}» actualizada`, p, id);
    return { ok: true, id, msg: `Plantilla «${nombre}» actualizada.` };
  }
  if (!orden) orden = Number((await uno<R>(`SELECT coalesce(max(orden),0) + 1 AS o FROM documentos.medico_legal_plantillas WHERE deleted_at IS NULL`))?.o) || 1;
  const r = await uno<{ id: number }>(`INSERT INTO documentos.medico_legal_plantillas (nombre, slug, contenido_html, activo, orden, creado_en, creado_por, version, descripcion, puntos_confirmar, requiere_lectura, palabras_clave)
    VALUES (:nombre, :slug, :html, true, :orden, now(), :u, '1', :desc, :pts, :req, :clave) RETURNING id::int`, { ...v, orden, u: q.uid });
  await log(q, 'guardar_plantilla', `Plantilla #${r!.id} «${nombre}» creada`, p, r!.id);
  return { ok: true, id: r!.id, msg: `Plantilla «${nombre}» creada.` };
}

export async function ordenPlantillas(q: Quien, i: Record<string, unknown>) {
  exigir(puede(q, G));
  const ids = (Array.isArray(i.ids) ? i.ids : s(i.ids).split(',')).map(Number).filter((x) => x > 0);
  if (!ids.length) throw err('No se recibió el orden.');
  await tx(async (c) => { for (const [k, id] of ids.entries()) await ej(`UPDATE documentos.medico_legal_plantillas SET orden = :o WHERE id = :id`, { o: k + 1, id }, c); });
  return { ok: true, msg: 'Orden guardado.' };
}
export async function activarPlantilla(q: Quien, i: Record<string, unknown>) {
  exigir(puede(q, G));
  const id = Number(i.id) || 0, on = i.activo === true || i.activo === '1' || i.activo === 1;
  if (!id) throw err('ID inválido.');
  await ej(`UPDATE documentos.medico_legal_plantillas SET activo = :on WHERE id = :id`, { on, id });
  return { ok: true, msg: on ? 'Plantilla activada.' : 'Plantilla desactivada.' };
}
/** Bloqueada si tiene documentos (se desactiva en su lugar). Se marca como borrada (deleted_at) y se rehace el orden. */
export async function eliminarPlantilla(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, G));
  const id = Number(i.id) || 0;
  if (!id) throw err('ID inválido.');
  const n = Number((await uno<R>(`SELECT count(*)::int AS c FROM documentos.medico_legales WHERE template_id = :id`, { id }))?.c) || 0;
  if (n > 0) throw err(`No se puede eliminar: hay ${n} documento(s) con esta plantilla. Desactívala en su lugar.`, 409);
  await tx(async (c) => {
    await ej(`UPDATE documentos.medico_legal_plantillas SET deleted_at = now(), deleted_by = :u, activo = false WHERE id = :id`, { id, u: q.uid }, c);
    const ids = await sel<{ id: number }>(`SELECT id::int FROM documentos.medico_legal_plantillas WHERE deleted_at IS NULL ORDER BY orden NULLS LAST, nombre`, {}, c);
    for (const [k, x] of ids.entries()) await ej(`UPDATE documentos.medico_legal_plantillas SET orden = :o WHERE id = :id`, { o: k + 1, id: x.id }, c);
  });
  await log(q, 'eliminar_plantilla', `Plantilla #${id} eliminada`, p, id);
  return { ok: true, msg: 'Plantilla eliminada y orden actualizado.' };
}

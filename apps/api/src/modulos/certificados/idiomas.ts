import type { IdiomaInfoCert, TextosIdiomaCert } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { TIPOS, err, exigir, idioma, log, puede, type Quien } from './comun';
import { claveGoogle, traducirLote } from './google';

/**
 * Idiomas de los certificados (pedido de Carlos, 22-nov-2026): Español e Inglés son fijos; los demás se crean desde
 * Plantillas → Idiomas. Al crear uno, la web manda la base en inglés (etiquetas del PDF, frases del encabezado y del pie,
 * nacionalidades, especialidades y todas las plantillas) y aquí se traduce TODO con Google; si no hay clave, queda en inglés
 * para editarlo. Así el PDF sale completo en el idioma nuevo, igual que en inglés.
 */
const FIJOS: IdiomaInfoCert[] = [
  { codigo: 'es', nombre: 'Español', nombre_es: 'Español', bandera: 'DO', fijo: true, textos: null },
  { codigo: 'en', nombre: 'English', nombre_es: 'Inglés', bandera: 'GB', fijo: true, textos: null },
];
const GRUPOS = ['etiquetas', 'frases', 'nacionalidad', 'especialidad'] as const;
type Fila = { codigo: string; nombre: string; nombre_es: string; bandera: string; textos: TextosIdiomaCert; n: number };

export async function listarIdiomas(conUso = false): Promise<IdiomaInfoCert[]> {
  const rows = await sel<Fila>(`SELECT i.codigo, i.nombre, i.nombre_es, i.bandera, i.textos${conUso ? `, (SELECT count(*)::int FROM documentos.certificados c
      WHERE c.idioma_certificado = i.codigo AND c.deleted_at IS NULL) AS n` : ', 0 AS n'} FROM documentos.certificado_idiomas i WHERE i.activo AND i.deleted_at IS NULL ORDER BY i.nombre_es`);
  return [...FIJOS, ...rows.map((r) => ({ codigo: r.codigo, nombre: r.nombre, nombre_es: r.nombre_es, bandera: r.bandera, fijo: false, textos: limpiar(r.textos), certificados: r.n }))];
}
/** Textos del PDF de un idioma creado (aunque se haya borrado: los certificados viejos siguen saliendo bien). */
export async function textosIdioma(codigo: string): Promise<TextosIdiomaCert | null> {
  const r = await uno<{ textos: TextosIdiomaCert }>('SELECT textos FROM documentos.certificado_idiomas WHERE codigo = :c', { c: codigo });
  return r ? limpiar(r.textos) : null;
}
export async function nombreIdioma() {
  return new Map([...FIJOS.map((f) => [f.codigo, f.nombre_es] as const),
    ...(await sel<{ codigo: string; nombre_es: string }>('SELECT codigo, nombre_es FROM documentos.certificado_idiomas')).map((r) => [r.codigo, r.nombre_es] as const)]);
}
/** Nombre y bandera de un idioma (para la página pública de validación). */
export async function infoIdioma(codigo: string) {
  const f = FIJOS.find((x) => x.codigo === codigo);
  if (f) return { nombre: f.nombre, bandera: f.bandera };
  const r = await uno<{ nombre: string; bandera: string }>('SELECT nombre, bandera FROM documentos.certificado_idiomas WHERE codigo = :c', { c: codigo });
  return { nombre: r?.nombre ?? codigo.toUpperCase(), bandera: r?.bandera ?? '' };
}
export async function idiomaExiste(codigo: string) {
  return codigo === 'es' || codigo === 'en' || !!(await uno('SELECT 1 FROM documentos.certificado_idiomas WHERE codigo = :c AND activo AND deleted_at IS NULL', { c: codigo }));
}

/** Solo textos (clave → valor), con límites; nada de HTML. */
function dic(v: unknown, max = 400): Record<string, string> {
  const o: Record<string, string> = {};
  if (!v || typeof v !== 'object') return o;
  for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, max)) {
    if (typeof x !== 'string' || k.length > 80) continue;
    o[k] = x.replace(/<[^>]*>/g, '').slice(0, 3000);
  }
  return o;
}
const limpiar = (t: unknown): TextosIdiomaCert => {
  const o = (t ?? {}) as Record<string, unknown>;
  return { etiquetas: dic(o.etiquetas), frases: dic(o.frases), nacionalidad: dic(o.nacionalidad), especialidad: dic(o.especialidad) };
};
function datos(i: Record<string, unknown>) {
  const nombre = String(i.nombre ?? '').trim().slice(0, 40), nombre_es = String(i.nombre_es ?? '').trim().slice(0, 40);
  const bandera = String(i.bandera ?? '').trim().toUpperCase();
  if (!nombre || !nombre_es) throw err('Escribe el nombre del idioma (como se dice en ese idioma y en español).');
  if (bandera && !/^[A-Z]{2}$/.test(bandera)) throw err('Elige la bandera de la lista.');
  return { nombre, nombre_es, bandera };
}

export async function crearIdioma(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'));
  const codigo = String(i.codigo ?? '').trim().toLowerCase(), d = datos(i);
  if (!/^[a-z]{2,3}(-[a-z]{2})?$/.test(codigo) || idioma(codigo) !== codigo) throw err('El código del idioma no es válido (ej.: fr, pt, it, de).');
  if (codigo === 'es' || codigo === 'en') throw err('Español e Inglés ya existen.');
  const ya = await uno<{ borrado: boolean }>('SELECT deleted_at IS NOT NULL AS borrado FROM documentos.certificado_idiomas WHERE codigo = :c', { c: codigo });
  if (ya && !ya.borrado) throw err('Ese idioma ya existe.');
  const base = (i.base ?? {}) as Record<string, unknown>, b = limpiar(base), pl = dic(base.plantillas, 10);
  // Todo a una lista, se traduce de una vez y se vuelve a repartir
  const piezas: [string, string, string][] = [...GRUPOS.flatMap((g) => Object.entries(b[g]).map(([k, v]) => [g, k, v] as [string, string, string])),
    ...Object.entries(pl).filter(([k]) => TIPOS.includes(k as (typeof TIPOS)[number])).map(([k, v]) => ['plantillas', k, v] as [string, string, string])];
  let traducido = false, aviso = '';
  if (i.traducir !== false && (await claveGoogle())) {
    try { const t = await traducirLote(piezas.map((x) => x[2]), 'en', codigo); t.forEach((v, n) => { piezas[n]![2] = v; }); traducido = true; }
    catch (e) { aviso = (e as Error).message; }
  } else if (i.traducir !== false) aviso = 'No hay clave de Google Translate: los textos quedaron en inglés para que los traduzcas.';
  const textos: TextosIdiomaCert = { etiquetas: {}, frases: {}, nacionalidad: {}, especialidad: {} }, plantillas: Record<string, string> = {};
  for (const [g, k, v] of piezas) (g === 'plantillas' ? plantillas : textos[g as (typeof GRUPOS)[number]])[k] = v;
  await ej(`INSERT INTO documentos.certificado_idiomas (codigo, nombre, nombre_es, bandera, textos, creado_por) VALUES (:c, :n, :ne, :b, :t::jsonb, :u)
    ON CONFLICT (codigo) DO UPDATE SET nombre = excluded.nombre, nombre_es = excluded.nombre_es, bandera = excluded.bandera, textos = excluded.textos, activo = true, deleted_at = NULL`,
  { c: codigo, n: d.nombre, ne: d.nombre_es, b: d.bandera, t: JSON.stringify(textos), u: q.uid });
  for (const [tipo, c] of Object.entries(plantillas)) {
    await ej(`UPDATE documentos.certificado_plantillas SET activo = false, actualizado_en = now() WHERE tipo_certificado = :t AND idioma = :i AND deleted_at IS NULL`, { t: tipo, i: codigo });
    await ej(`INSERT INTO documentos.certificado_plantillas (tipo_certificado, idioma, nombre, contenido_base, activo, creado_en, actualizado_en) VALUES (:t, :i, :n, :c, true, now(), now())`,
      { t: tipo, i: codigo, n: `Plantilla ${tipo} (${codigo})`, c: c.trim().slice(0, 5000) });
  }
  await log(q, 'crear_idioma_certificado', `Idioma '${codigo}' (${d.nombre_es}) creado${traducido ? ' y traducido con Google' : ''}`, p);
  return { ok: true, traducido, aviso, msg: traducido ? `${d.nombre_es} listo: el PDF y todas las plantillas quedaron traducidos. Revísalos.` : `${d.nombre_es} creado.` };
}

export async function guardarIdioma(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'));
  const codigo = idioma(i.codigo), d = datos(i), t = limpiar(i.textos);
  const r = await uno('UPDATE documentos.certificado_idiomas SET nombre = :n, nombre_es = :ne, bandera = :b, textos = :t::jsonb WHERE codigo = :c AND deleted_at IS NULL RETURNING id',
    { c: codigo, n: d.nombre, ne: d.nombre_es, b: d.bandera, t: JSON.stringify(t) });
  if (!r) throw err('Ese idioma no existe o es uno de los fijos.', 404, 'no_encontrado');
  await log(q, 'editar_idioma_certificado', `Idioma '${codigo}' (${d.nombre_es}) actualizado`, p);
  return { ok: true, msg: 'Idioma guardado.' };
}

/** Se quita de la lista (soft delete); los certificados ya emitidos en ese idioma siguen saliendo con sus textos. */
export async function borrarIdioma(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'));
  const codigo = idioma(i.codigo);
  const r = await uno<{ nombre_es: string }>('UPDATE documentos.certificado_idiomas SET deleted_at = now(), activo = false WHERE codigo = :c AND deleted_at IS NULL RETURNING nombre_es', { c: codigo });
  if (!r) throw err('Ese idioma no existe o es uno de los fijos.', 404, 'no_encontrado');
  await log(q, 'borrar_idioma_certificado', `Idioma '${codigo}' (${r.nombre_es}) quitado de la lista`, p);
  return { ok: true, msg: `${r.nombre_es} ya no aparece al emitir. Los certificados ya hechos no cambian.` };
}

import { plantillaDocSchema, type PlantillaDoc } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';
import { cfgBool, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { exigir, log, puede, type Quien } from './comun';

/**
 * doc-3, doc-4a y doc-4b: el diseño de bloques de cada hoja. Recetas, órdenes, referimientos e indicaciones comparten uno (tipo
 * 'receta'); el informe de PACS, la evaluación médica y los médico-legales tienen el suyo (encabezado y pie; el cuerpo sigue en su editor).
 * Cada documento guarda la versión con la que salió (plantilla_id); «Usar el diseño nuevo» de cada tipo decide si los
 * documentos NUEVOS salen con él.
 */
export type TipoDiseno = 'receta' | 'informe_pacs' | 'imagenes_pacs' | 'evaluacion' | 'medicolegal';
const TIPOS: Record<TipoDiseno, { cfg: string; cat: string; nombre: string; nuevos: string }> = {
  receta: { cfg: 'indicacion_diseno_nuevo', cat: 'indicaciones', nombre: 'recetas y órdenes', nuevos: 'Las recetas y órdenes nuevas' },
  informe_pacs: { cfg: 'pacs_diseno_nuevo', cat: 'pacs', nombre: 'informes de PACS', nuevos: 'Los informes de PACS que se firmen' },
  imagenes_pacs: { cfg: 'pacs_imagenes_diseno_nuevo', cat: 'pacs', nombre: 'hojas de imágenes de PACS', nuevos: 'Las hojas de imágenes y los collages nuevos' },
  evaluacion: { cfg: 'eval_diseno_nuevo', cat: 'evaluaciones', nombre: 'evaluaciones médicas', nuevos: 'Las evaluaciones que se firmen' },
  medicolegal: { cfg: 'dl_diseno_nuevo', cat: 'legales', nombre: 'documentos médico-legales', nuevos: 'Los documentos médico-legales que se firmen' },
};
export const tipoDiseno = (x: unknown): TipoDiseno => (x === 'informe_pacs' || x === 'imagenes_pacs' || x === 'evaluacion' || x === 'medicolegal' ? x : 'receta');

export async function disenoDe(id: number, tipo: TipoDiseno = 'receta'): Promise<PlantillaDoc | null> {
  const f = await uno<{ contenido: unknown }>(`SELECT contenido FROM documentos.plantillas WHERE id = :id AND tipo = :tipo`, { id, tipo });
  const r = plantillaDocSchema.safeParse(f?.contenido);
  return r.success ? r.data : null;
}

/** Quién edita el diseño de cada tipo: el permiso de configurar su módulo. */
export const puedeDiseno = (q: Quien, tipo: TipoDiseno) => (tipo === 'informe_pacs' || tipo === 'imagenes_pacs' ? puede(q, 'puede_cfg_pacs')
  : tipo === 'evaluacion' ? puede(q, 'puede_cfg_evaluaciones') : tipo === 'medicolegal' ? puede(q, 'puede_gestionar_plantillas_doc') : puede(q, 'puede_configurar_sistema') && puede(q, 'puede_cfg_indicaciones'));
/** El mismo permiso de Plantillas › Indicación médica (Configuraciones por sección). */
export const puedeDisenoIm = (q: Quien) => puedeDiseno(q, 'receta');

export const disenoActivo = (tipo: TipoDiseno = 'receta') => cfgBool(TIPOS[tipo].cfg, false);

/** El diseño publicado de un tipo, si «Usar el diseño nuevo» está encendido (lo que sale en un documento sin firmar). */
export async function disenoEnUso(tipo: TipoDiseno): Promise<{ id: number; contenido: PlantillaDoc } | null> {
  if (!(await disenoActivo(tipo))) return null;
  const f = await uno<{ id: number; contenido: unknown }>(`SELECT id::int, contenido FROM documentos.plantillas
    WHERE tipo = :tipo AND idioma = 'es' AND estado = 'publicada' AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { tipo });
  const r = plantillaDocSchema.safeParse(f?.contenido);
  return f && r.success ? { id: f.id, contenido: r.data } : null;
}

/** El diseño de un documento: el guardado al firmarlo; sin firmar, el que esté en uso. */
export async function disenoDoc(tipo: TipoDiseno, guardado: unknown, firmado: boolean): Promise<PlantillaDoc | null> {
  if (Number(guardado)) return disenoDe(Number(guardado), tipo);
  return firmado ? null : (await disenoEnUso(tipo))?.contenido ?? null;
}

/** Cómo está «Usar el diseño nuevo» en los tipos que puede ver quien pregunta. */
export async function estadoDisenos(q: Quien) {
  const r: Partial<Record<TipoDiseno, boolean>> = {};
  for (const t of Object.keys(TIPOS) as TipoDiseno[]) if (puedeDiseno(q, t)) r[t] = await disenoActivo(t);
  return r;
}

export async function ponerDiseno(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const tipo = tipoDiseno(i.tipo), t = TIPOS[tipo];
  exigir(puedeDiseno(q, tipo), 'No tienes permiso para configurar esta sección. Contacta al superadministrador.');
  const activo = i.activo === true, antes = await disenoActivo(tipo);
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES (:k, :v, 'bool', :cat, now(), :u)
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { k: t.cfg, cat: t.cat, v: activo ? '1' : '0', u: q.uid });
  recargarConfig();
  if (antes !== activo) await log(q, tipo === 'receta' ? 'diseno_indicacion' : `diseno_${tipo}`, `«Usar el diseño nuevo» de ${t.nombre} ${activo ? 'encendido' : 'apagado'}`, p);
  return { ok: true, activo, msg: `${t.nuevos} saldrán con el diseño ${activo ? 'nuevo' : 'de siempre'}.` };
}

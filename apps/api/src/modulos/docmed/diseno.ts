import { plantillaDocSchema, type PlantillaDoc } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';
import { cfgBool, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { exigir, log, puede, type Quien } from './comun';

/**
 * doc-3: el diseño de bloques de recetas, órdenes, referimientos e indicaciones (uno común, tipo 'receta'). Cada documento
 * guarda la versión con la que salió (plantilla_id); «Usar el diseño nuevo» decide si los documentos NUEVOS salen con él.
 */
export async function disenoDe(id: number): Promise<PlantillaDoc | null> {
  const f = await uno<{ contenido: unknown }>(`SELECT contenido FROM documentos.plantillas WHERE id = :id AND tipo = 'receta'`, { id });
  const r = plantillaDocSchema.safeParse(f?.contenido);
  return r.success ? r.data : null;
}

/** El mismo permiso de Plantillas › Indicación médica (Configuraciones por sección). */
export const puedeDisenoIm = (q: Quien) => puede(q, 'puede_configurar_sistema') && puede(q, 'puede_cfg_indicaciones');

export const disenoActivo = () => cfgBool('indicacion_diseno_nuevo', false);

export async function ponerDiseno(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puedeDisenoIm(q), 'No tienes permiso para configurar esta sección. Contacta al superadministrador.');
  const activo = i.activo === true, antes = await disenoActivo();
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES ('indicacion_diseno_nuevo', :v, 'bool', 'indicaciones', now(), :u)
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { v: activo ? '1' : '0', u: q.uid });
  recargarConfig();
  if (antes !== activo) await log(q, 'diseno_indicacion', `«Usar el diseño nuevo» de recetas y órdenes ${activo ? 'encendido' : 'apagado'}`, p);
  return { ok: true, activo, msg: activo ? 'Las recetas y órdenes nuevas saldrán con el diseño nuevo.' : 'Las recetas y órdenes nuevas saldrán con el diseño de siempre.' };
}

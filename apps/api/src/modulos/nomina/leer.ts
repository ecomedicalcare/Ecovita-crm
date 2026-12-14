import type { CategoriaEmpresa, ParametrosNomina, UnidadParametro, Verificacion } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';

/**
 * Parámetros legales de la nómina con su vigencia y fuente (plan-nomina §2a), la escala del ISR y la categoría de la
 * empresa vigente (§2b) hoy o, con `aFecha`, en esa fecha (FIN-3: la quincena usa la de su cierre). Solo lectura: los
 * cambios entran con una migración o, desde nom-1, con aprobación.
 */
export async function parametros(aFecha?: string): Promise<ParametrosNomina> {
  const [filas, isr, cat] = await Promise.all([
    sel<{ clave: string; valor: string; unidad: UnidadParametro; desde: string; fuente: string; verificacion: Verificacion; nota: string | null }>(
      `SELECT clave, valor::text, unidad, to_char(vigente_desde, 'YYYY-MM-DD') AS desde, fuente, verificacion, nota
         FROM nomina.parametros WHERE deleted_at IS NULL ORDER BY clave, vigente_desde`),
    sel<{ desde_f: string; desde: string; tasa: string; fijo: string; verificacion: Verificacion }>(
      `SELECT to_char(vigente_desde, 'YYYY-MM-DD') AS desde_f, desde::text, tasa::text, fijo::text, verificacion
         FROM nomina.isr_escala WHERE deleted_at IS NULL ORDER BY vigente_desde, desde`),
    uno<{ categoria: CategoriaEmpresa; desde: string; trabajadores: number; ventas: string }>(
      `SELECT categoria, to_char(vigente_desde, 'YYYY-MM-DD') AS desde, trabajadores, ventas_anuales::text AS ventas
         FROM nomina.categoria_empresa WHERE deleted_at IS NULL AND vigente_desde <= coalesce(:f::date, current_date)
        ORDER BY vigente_desde DESC LIMIT 1`, { f: aFecha ?? null }),
  ]);
  return {
    parametros: filas.map((f) => ({ clave: f.clave, valor: Number(f.valor), unidad: f.unidad, vigenteDesde: f.desde, fuente: f.fuente, verificacion: f.verificacion, nota: f.nota })),
    isr: isr.map((t) => ({ vigenteDesde: t.desde_f, desde: Number(t.desde), tasa: Number(t.tasa), fijo: Number(t.fijo), verificacion: t.verificacion })),
    categoria: cat ? { categoria: cat.categoria, vigenteDesde: cat.desde, trabajadores: cat.trabajadores, ventasAnuales: Number(cat.ventas) } : null,
  };
}

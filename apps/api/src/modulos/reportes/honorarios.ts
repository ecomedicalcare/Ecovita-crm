import { produccionHonorarios } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { partesCobradas } from '../honorarios/partes';
import { reglasYAcuerdos } from '../honorarios/produccion';

/**
 * hon-4c (P10, aprobada por Carlos el 17-dic-2026): los honorarios del período para el margen y la producción por médico.
 * Cada parte cobrada lleva el honorario de su liquidación (calculada, aprobada o pagada: la suma de lo liquidado, ajustes
 * incluidos); la que no (o la de un borrador), el estimado con la regla y el acuerdo vigentes ese día (el mismo cálculo de Honorarios › Producción).
 */
export interface Honorario { h: number; estimado: boolean; insumos: number }
export interface HonorariosPeriodo { porItem: Map<string, Honorario>; porMedico: Map<number, Honorario> }
/** Llave del estudio en el margen: el ítem del catálogo o, sin ítem, su nombre. */
export const llaveItem = (item: number | null | undefined, nombre: string) => (item ? `i${item}` : `n${nombre}`);
const r2 = (n: number) => Math.round(n * 100) / 100;

export async function honorariosPeriodo(desde: string, hasta: string): Promise<HonorariosPeriodo> {
  // Solo lo cobrado en caja (Ventas, POS y Agenda): lo que paga la ARS no entra en el cobrado de estos reportes
  const [todas, ra] = await Promise.all([partesCobradas(desde, hasta), reglasYAcuerdos(desde, hasta)]);
  const partes = todas.filter((x) => x.origen === 'paciente');
  const ids = [...new Set(partes.map((x) => x.medico_id))];
  const prod = produccionHonorarios({ desde, hasta, reglas: ra.reglas, acuerdos: ra.acuerdos, medicos: ids.map((id) => ({ medico_id: id,
    nombre: '', especialidad_id: ra.medicos.find((m) => m.id === id)?.especialidad_id ?? null, estudios: partes.filter((x) => x.medico_id === id) })) });
  const liq = partes.length ? await sel<{ parte: string; h: number }>(`SELECT x.parte, sum(x.honorario)::float8 AS h FROM nomina.honorario_liq_partes x
    JOIN nomina.honorario_liquidaciones l ON l.id = x.liquidacion_id WHERE NOT x.liberada AND l.estado IN ('calculada', 'aprobada', 'pagada') AND l.deleted_at IS NULL
    AND x.parte = ANY(:ids::text[]) GROUP BY x.parte`, { ids: partes.map((x) => x.id) }) : [];
  const real = new Map(liq.map((x) => [x.parte, x.h]));
  // La misma receta del margen por estudio (artículos vigentes, costo promedio de hoy), para que ambos cuadren
  const receta = new Map((await sel<{ item: number; c: number }>(`SELECT x.item_id::int AS item, sum(x.cantidad * coalesce(a.costo_unitario, 0))::float8 AS c
    FROM inventario.insumos_estudio x JOIN inventario.articulos a ON a.id = x.articulo_id AND a.deleted_at IS NULL WHERE x.deleted_at IS NULL GROUP BY x.item_id`))
    .map((x) => [x.item, x.c]));
  const porItem = new Map<string, Honorario>(), porMedico = new Map<number, Honorario>();
  const sumar = <K>(m: Map<K, Honorario>, k: K, h: number, est: boolean, ins: number) => {
    const a = m.get(k) ?? { h: 0, estimado: false, insumos: 0 };
    m.set(k, { h: r2(a.h + h), estimado: a.estimado || est, insumos: r2(a.insumos + ins) });
  };
  // Los insumos (receta × cantidad) cuentan una vez por estudio aunque se cobre en varias partes
  const vistos = new Set<string>();
  for (const pm of prod.medicos) for (const f of pm.filas) {
    const liquidada = real.has(f.id), h = liquidada ? real.get(f.id)! : f.actual, est = !liquidada && h !== 0;
    const k = f.clave ?? f.id, ins = vistos.has(k) || !f.item_id ? 0 : (vistos.add(k), (receta.get(f.item_id) ?? 0) * (f.cantidad || 1));
    sumar(porItem, llaveItem(f.item_id, f.servicio), h, est, ins);
    sumar(porMedico, pm.medico_id, h, est, ins);
  }
  return { porItem, porMedico };
}

import type { FiltrosRs } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel } from '@/lib/pg';
import { estadoCobro } from '../ventas/estadoCobro';
import { fin13Activo } from '../clinico/ordenes';
import { evaluacionesRs } from './consulta';

const A_EMPRESA = ['pagado', 'credito', 'cortesia', 'legado'];

/**
 * fin-13d (parte 2) · El reporte de salud de la empresa hereda la entrega de cada evaluación que reúne (D1 y D7 de Carlos,
 * 7-dic-2026): a la empresa solo sale si todas están pagadas, a crédito aprobado, cubiertas, en cortesía o son de antes de
 * fin-13. Si alguna está retenida, el envío se frena y el PDF del emitido sale como vista previa (sin firma, sello ni QR).
 * Con fin-13 apagado no cambia nada.
 */
export async function retenidasRs(f: FiltrosRs): Promise<string[]> {
  if (!(await fin13Activo())) return [];
  const ids = (await evaluacionesRs(f)).map((e) => e.id);
  if (!ids.length) return [];
  const rows = await sel<{ codigo: string; orden: number }>(`SELECT codigo, orden_id::int AS orden FROM clinico.evaluaciones
    WHERE id = ANY(:ids::bigint[]) AND orden_id IS NOT NULL ORDER BY codigo`, { ids });
  const fuera: string[] = [];
  // Carlos (8-dic-2026): a la empresa solo sale lo pagado o a crédito aprobado (también lo urgente). La cortesía no debe
  // nada y lo de antes de fin-13 no se retiene.
  for (const r of rows) { const c = await estadoCobro(r.orden); if (c && !A_EMPRESA.includes(c.estado)) fuera.push(r.codigo); }
  return fuera;
}

const lista = (c: string[]) => `${c.slice(0, 5).join(', ')}${c.length > 5 ? ` y ${c.length - 5} más` : ''}`;

/** Envío a la empresa: 409 `cobro_pendiente` con las evaluaciones que faltan por pagar. */
export async function exigirCobroRs(f: FiltrosRs): Promise<void> {
  const c = await retenidasRs(f);
  if (c.length) throw new HttpError(409, `El reporte reúne ${c.length} evaluación(es) con la entrega retenida por el cobro (${lista(c)}). Se envía a la empresa cuando estén pagadas o a crédito aprobado (también las urgentes).`, 'cobro_pendiente');
}

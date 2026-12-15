import { escalaNuevaSchema, finQuincena, parametroNuevoSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { duplicado, exigir, validar, type Quien } from './comun';

/**
 * Nuevas vigencias de los parámetros legales y de la escala del ISR (nom-3, D3 y D7). Nada se pisa: cada valor nuevo
 * entra con su fecha y su fuente, y el cálculo toma el vigente en la quincena. Lo hace quien aprueba la nómina.
 */
const NUEVAS = new Set(['sfs_dependiente_adicional']); // claves que nom-3 espera y que no vienen sembradas
/** Lo aprobado no se mueve: un valor nuevo rige después de la última quincena aprobada. */
async function despuesDeLoAprobado(desde: string) {
  const u = await uno<{ q: string | null }>(`SELECT to_char(max(quincena), 'YYYY-MM-DD') AS q FROM nomina.periodos WHERE tipo = 'quincena' AND estado <> 'calculada'`);
  if (u?.q && desde <= finQuincena(u.q)) throw new HttpError(409, `Ya hay quincenas aprobadas hasta el ${finQuincena(u.q)}: el valor nuevo rige después.`, 'desde');
}
const exigirAprobar = (q: Quien) => exigir(q, 'puede_aprobar_nomina', 'Solo quien aprueba la nómina cambia los parámetros legales.');

export async function guardarParametro(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirAprobar(q);
  const d = validar(parametroNuevoSchema, i);
  const antes = await uno<{ unidad: string }>(`SELECT unidad FROM nomina.parametros WHERE clave = :clave AND deleted_at IS NULL LIMIT 1`, d);
  if (!antes && !NUEVAS.has(d.clave)) throw new HttpError(400, 'Ese parámetro no existe.', 'clave');
  if (antes && antes.unidad !== d.unidad) throw new HttpError(400, 'La unidad no coincide con la del parámetro.', 'unidad');
  await despuesDeLoAprobado(d.desde);
  const r = await uno<{ id: number }>(`INSERT INTO nomina.parametros (clave, valor, unidad, vigente_desde, fuente, verificacion, nota, creado_por)
    VALUES (:clave, :valor, :unidad, :desde::date, :fuente, 'oficial', nullif(:nota, ''), :u) RETURNING id::int`, { ...d, u: q.uid })
    .catch((e) => duplicado(e, 'Ya hay un valor de ese parámetro desde esa fecha.', 'desde'));
  await registrarLog(q.uid, 'parametro_nomina', 'nomina', `${d.clave} = ${d.valor} desde ${d.desde} (${d.fuente})`, p, { referencia: r!.id });
  return { mensaje: 'Parámetro guardado con su vigencia.' };
}

/** Escala del ISR de un año: reemplaza la cargada para esa fecha (la «Por confirmar» de la prensa) por la oficial. */
export async function guardarEscala(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirAprobar(q);
  const d = validar(escalaNuevaSchema, i);
  await despuesDeLoAprobado(d.desde);
  const antes = await tx(async (c) => {
    const previos = await sel<{ desde: string; tasa: string; fijo: string; verificacion: string }>(`SELECT desde::text, tasa::text, fijo::text, verificacion
      FROM nomina.isr_escala WHERE vigente_desde = :desde::date AND deleted_at IS NULL ORDER BY desde`, d, c);
    await ej(`UPDATE nomina.isr_escala SET deleted_at = now(), deleted_by = :u WHERE vigente_desde = :desde::date AND deleted_at IS NULL`, { ...d, u: q.uid }, c);
    for (const t of d.tramos)
      await ej(`INSERT INTO nomina.isr_escala (vigente_desde, desde, tasa, fijo, fuente, verificacion, creado_por)
        VALUES (:desde::date, :t_desde, :tasa, :fijo, :fuente, 'oficial', :u)`, { desde: d.desde, t_desde: t.desde, tasa: t.tasa, fijo: t.fijo, fuente: d.fuente, u: q.uid }, c);
    return previos;
  });
  await registrarLog(q.uid, 'escala_isr', 'nomina', `Escala del ISR desde ${d.desde}: ${d.tramos.map((t) => `${t.desde}→${t.tasa} %`).join(', ')} (${d.fuente})`, p, { antes, nuevos: d.tramos });
  return { mensaje: 'Escala del ISR guardada como oficial.' };
}

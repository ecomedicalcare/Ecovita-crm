import {
  DIAS_SIN_ENVIAR, filaQuienFactura, medicoArsSchema, type AvisoHonorario, type DatosQuienFactura, type FilaQuienFactura, type MedicoArs,
  type QuienFactura,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { idDe, puede, validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { M, exigirGestionar, hoyRD } from './comun';

/**
 * hon-2a (A1, A2, A4 de docs/investigacion-honorarios-ars.md): quién le factura a cada ARS lo de cada médico.
 * - A1: la tabla por médico (código de prestador y quién factura); sin fila, factura la clínica.
 * - A2: lo que dicen las citas de los últimos 6 meses, para sugerir; nada cambia solo.
 * - A4: el choque (cobro doble o dinero sin enviar a la ARS), que también sale en la campana.
 */
const COLS = `x.medico_id::int, x.ars_id::int, a.nombre AS ars, x.codigo, x.factura`;
export const medicoArs = (med?: number) => sel<MedicoArs>(`SELECT ${COLS} FROM clinico.medico_ars x JOIN finanzas.ars a ON a.id = x.ars_id
  WHERE x.deleted_at IS NULL${med ? ' AND x.medico_id = :med' : ''} ORDER BY a.nombre`, { med });

export async function guardarMedicoArs(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const v = validar(medicoArsSchema, i);
  const r = await tx(async (c) => {
    const m = await uno<{ nombre: string }>(`SELECT trim(nombre || ' ' || coalesce(apellido, '')) AS nombre FROM clinico.medicos WHERE id = :id AND deleted_at IS NULL`, { id: v.medico_id }, c);
    if (!m) throw new HttpError(404, 'El médico ya no existe.', 'medico_id');
    const a = await uno<{ nombre: string }>(`SELECT nombre FROM finanzas.ars WHERE id = :id AND deleted_at IS NULL`, { id: v.ars_id }, c);
    if (!a) throw new HttpError(404, 'Esa ARS ya no existe.', 'ars_id');
    const antes = await uno<MedicoArs & { id: number }>(`SELECT x.id::int, ${COLS} FROM clinico.medico_ars x JOIN finanzas.ars a ON a.id = x.ars_id
      WHERE x.medico_id = :medico_id AND x.ars_id = :ars_id AND x.deleted_at IS NULL FOR UPDATE OF x`, v, c);
    if (antes) await ej(`UPDATE clinico.medico_ars SET codigo = :codigo, factura = :factura, actualizado_por = :u, actualizado_en = now() WHERE id = :id`,
      { ...v, u: q.uid, id: antes.id }, c);
    else await ej(`INSERT INTO clinico.medico_ars (medico_id, ars_id, codigo, factura, creado_por, actualizado_por) VALUES (:medico_id, :ars_id, :codigo, :factura, :u, :u)`,
      { ...v, u: q.uid }, c);
    return { medico: m.nombre, ars: a.nombre, antes };
  });
  await registrarLog(q.uid, 'medico_ars', M, `${r.ars} de ${r.medico}: factura ${v.factura === 'medico' ? 'el médico' : 'la clínica'}`, p,
    { referencia: v.medico_id, nuevos: { antes: r.antes ?? null, despues: v } });
  return { mensaje: `Anotado: a ${r.ars} le factura ${v.factura === 'medico' ? 'el médico' : 'la clínica'}.` };
}

export async function quitarMedicoArs(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const o = (i ?? {}) as { medico_id?: unknown; ars_id?: unknown };
  const med = idDe(o.medico_id, 'medico_id'), ars = idDe(o.ars_id, 'ars_id');
  const antes = await uno<MedicoArs>(`UPDATE clinico.medico_ars x SET deleted_at = now(), deleted_by = :u FROM finanzas.ars a
    WHERE a.id = x.ars_id AND x.medico_id = :med AND x.ars_id = :ars AND x.deleted_at IS NULL RETURNING ${COLS}`, { med, ars, u: q.uid });
  if (!antes) throw new HttpError(404, 'Esa ARS ya no estaba anotada.', 'ars_id');
  await registrarLog(q.uid, 'quitar_medico_ars', M, `${antes.ars} quitada del médico #${med}: vuelve a facturar la clínica`, p, { referencia: med, nuevos: { antes } });
  return { mensaje: `${antes.ars} quitada: vuelve a facturar la clínica.` };
}

/** Las citas completadas con ARS y cobertura, por médico × ARS, y si la clínica las envió a la ARS. */
async function conteos(desde: string, hasta: string) {
  return sel<{ medico_id: number; medico: string; ars_id: number; ars: string; citas: number; enviadas: number; sin_enviar: number; recientes: number }>(`
    WITH c AS (
      SELECT ci.medico_id, ci.ars_id, r.estado, ci.fecha < now() - make_interval(days => :dias) AS vieja
      FROM agenda.citas ci LEFT JOIN finanzas.ars_reclamos r ON r.cita_id = ci.id AND r.estado <> 'anulado'
      WHERE ci.deleted_at IS NULL AND ci.estado = 'completada' AND ci.ars_id IS NOT NULL AND ci.medico_id IS NOT NULL AND ci.cobertura > 0
        AND ci.fecha >= (:d::date)::timestamp AT TIME ZONE 'America/Santo_Domingo' AND ci.fecha < (:h::date + 1)::timestamp AT TIME ZONE 'America/Santo_Domingo')
    SELECT c.medico_id::int, trim(m.nombre || ' ' || coalesce(m.apellido, '')) AS medico, c.ars_id::int, a.nombre AS ars, count(*)::int AS citas,
      count(*) FILTER (WHERE c.estado IN ('reclamado', 'pagado', 'glosado'))::int AS enviadas,
      count(*) FILTER (WHERE coalesce(c.estado, 'por_reclamar') = 'por_reclamar' AND c.vieja)::int AS sin_enviar,
      count(*) FILTER (WHERE coalesce(c.estado, 'por_reclamar') = 'por_reclamar' AND NOT c.vieja)::int AS recientes
    FROM c JOIN clinico.medicos m ON m.id = c.medico_id JOIN finanzas.ars a ON a.id = c.ars_id
    GROUP BY c.medico_id, m.nombre, m.apellido, c.ars_id, a.nombre ORDER BY medico, ars`, { d: desde, h: hasta, dias: DIAS_SIN_ENVIAR });
}

const seisMeses = (hoy: string) => { const d = new Date(`${hoy}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 6); return d.toISOString().slice(0, 10); };

async function filas(desde: string, hasta: string): Promise<FilaQuienFactura[]> {
  const [cs, anot, meds] = await Promise.all([conteos(desde, hasta), medicoArs(),
    sel<{ id: number; nombre: string }>(`SELECT id::int, trim(nombre || ' ' || coalesce(apellido, '')) AS nombre FROM clinico.medicos WHERE deleted_at IS NULL`)]);
  const de = (m: number, a: number) => anot.find((x) => x.medico_id === m && x.ars_id === a);
  const out = cs.map((c) => { const x = de(c.medico_id, c.ars_id); return filaQuienFactura({ ...c, anotado: x?.factura ?? null, codigo: x?.codigo ?? null }); });
  // Lo anotado sin citas en el período también sale, para verlo y corregirlo
  for (const x of anot) if (!cs.some((c) => c.medico_id === x.medico_id && c.ars_id === x.ars_id))
    out.push(filaQuienFactura({ medico_id: x.medico_id, medico: meds.find((m) => m.id === x.medico_id)?.nombre ?? `Médico #${x.medico_id}`, ars_id: x.ars_id,
      ars: x.ars, citas: 0, enviadas: 0, sin_enviar: 0, recientes: 0, anotado: x.factura as QuienFactura, codigo: x.codigo }));
  return out.sort((a, b) => a.medico.localeCompare(b.medico, 'es') || a.ars.localeCompare(b.ars, 'es'));
}

/** A2: el reporte «¿Quién le factura a la ARS?» de los últimos 6 meses. */
export async function quienFactura(q: Quien): Promise<DatosQuienFactura> {
  exigirGestionar(q);
  const hasta = hoyRD(), desde = seisMeses(hasta);
  return { desde, hasta, filas: await filas(desde, hasta), editar: puede(q, 'puede_gestionar_honorarios') };
}

/** A4: los choques, para la campana de quien gestiona los honorarios. */
export async function avisosHonorarios(): Promise<AvisoHonorario[]> {
  const hasta = hoyRD();
  return (await filas(seisMeses(hasta), hasta)).filter((f) => f.choque).map((f) => {
    const n = f.choque === 'doble' ? f.enviadas : f.sin_enviar;
    return { id: `hon_ars_${f.choque}_${f.medico_id}_${f.ars_id}_${n}`, tipo: f.choque!, medico_id: f.medico_id, medico: f.medico, ars: f.ars, citas: n };
  });
}

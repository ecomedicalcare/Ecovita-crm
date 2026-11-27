import { redondear2 } from '@ecovita/shared';
import { cfgBool, cfgTexto, recargarConfig } from '../acceso/config';
import { ej, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, log, puede, sumarDias, type Quien, SOLO_EN_VENTAS } from './comun';

/**
 * Cierre automático (agenda-cierre.php · guardar_auto): a la hora indicada, el equipo marcado como «caja» imprime solo el
 * cierre del día (una vez por día). Aquí se guarda la hora y si lleva el monto de cada paciente; solo con el permiso
 * «Configurar el sistema». Y el total del período anterior para comparar.
 */
export async function autoCierre(q: Quien) {
  return { activo: await cfgBool('cierre_auto', false), hora: (await cfgTexto('cierre_auto_hora', '18:00')).slice(0, 5) || '18:00', montos: await cfgBool('cierre_auto_montos', true),
    configurar: puede(q, 'puede_configurar_sistema') };
}

export async function guardarCierreAuto(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_configurar_sistema'), 'Necesitas el permiso «Configurar el sistema».');
  const hora = String(i.hora ?? '18:00');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw err('Hora no válida.');
  const poner = (clave: string, valor: string, tipo: string) => ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
      VALUES (:c, :v, :t, 'agenda', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { c: clave, v: valor, t: tipo, u: q.uid });
  await poner('cierre_auto', i.activo ? '1' : '0', 'bool');
  await poner('cierre_auto_hora', hora, 'string');
  await poner('cierre_auto_montos', i.montos ? '1' : '0', 'bool');
  recargarConfig();
  await log(q, 'config_cierre_auto', `Cierre automático ${i.activo ? `a las ${hora}` : 'apagado'}${i.montos ? ' · con montos' : ''}`, p);
  return { ok: true as const, msg: i.activo ? `Cierre automático a las ${hora}.` : 'Cierre automático apagado.', auto: await autoCierre(q) };
}

/** Lo facturado en el período anterior del mismo largo (mismo criterio que el cierre), para comparar. */
export async function totalAnterior(desde: string, hasta: string, metodo: number, medico: number) {
  const largo = Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5) + 1;
  const h = sumarDias(desde, -1), d = sumarDias(desde, -largo);
  const r = await uno<{ t: number }>(`SELECT coalesce(sum(coalesce(c.monto_pagado, c.costo_final, 0)), 0)::float8 AS t FROM agenda.citas c
    WHERE c.deleted_at IS NULL AND c.estado <> 'cancelada' AND c.pagado_at IS NOT NULL ${SOLO_EN_VENTAS}
      AND (c.pagado_at AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d::date AND :h::date
      ${metodo > 0 ? 'AND c.metodo_pago_id = :m' : metodo === -1 ? 'AND c.metodo_pago_id IS NULL' : ''} ${medico > 0 ? 'AND (c.medico_id = :med OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :med AND x.deleted_at IS NULL))' : ''}`, { d, h, m: metodo, med: medico });
  return redondear2(Number(r?.t ?? 0)); // H15
}

const POR_MEDICO = `AND (c.medico_id = :med OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :med AND x.deleted_at IS NULL))`;
/** flu-1 / H7: las citas completadas en el período que no se han cobrado. No suman al cierre: se muestran aparte. */
export async function porCobrar(desde: string, hasta: string, medico: number) {
  const r = await uno<{ n: number; t: number }>(`SELECT count(*)::int AS n, coalesce(sum(coalesce(c.costo_final, 0)), 0)::float8 AS t FROM agenda.citas c
    WHERE c.deleted_at IS NULL AND c.estado = 'completada' AND c.pagado_at IS NULL AND (c.fecha AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d::date AND :h::date
      ${medico > 0 ? POR_MEDICO : ''}`, { d: desde, h: hasta, med: medico });
  return { n: Number(r?.n ?? 0), total: redondear2(Number(r?.t ?? 0)) };
}

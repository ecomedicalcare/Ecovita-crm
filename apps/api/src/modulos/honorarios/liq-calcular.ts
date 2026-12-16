import {
  armarPartesMes, calcularMesSchema, finDeMes, nombreMesLiq, produccionMedico, totalesLiqHonorario, vigenteEn, type FilaSimulada, type Liquidada,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { M, exigirGestionar, hoyRD } from './comun';
import { partesCobradas } from './partes';
import { reglasYAcuerdos } from './produccion';

/**
 * Calcular el mes (hon-3a, L1–L4): crea o rehace la liquidación de cada médico con producción en el mes. No toca las
 * aprobadas ni las pagadas (lo que les llegue tarde entra el mes siguiente). Antes de que termine el mes queda en
 * borrador. Un paso a la vez (candado), y todo o nada.
 */
const ATRAS = 3; // meses hacia atrás donde se busca lo que llegó tarde a un mes ya liquidado (L3)
const menosMeses = (mes: string, n: number) => {
  const t = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1 - n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};

/** L8: la retención a personas físicas vigente en la fecha (Reglas de ley). */
export async function tasaRetencion(fecha: string, c?: Cliente): Promise<number> {
  const r = await uno<{ v: number }>(`SELECT valor::float8 AS v FROM nomina.parametros WHERE clave = 'retencion_honorarios_pf' AND deleted_at IS NULL
    AND vigente_desde <= :f::date ORDER BY vigente_desde DESC LIMIT 1`, { f: fecha }, c);
  if (!r) throw new HttpError(409, 'Falta la retención de honorarios en Reglas de ley.', 'retencion');
  return r.v;
}

type Ex = { id: number; medico_id: number; estado: string; manuales: number };
const fila = (f: FilaSimulada) => ({
  parte: f.id, clave: f.clave ?? f.id, fecha: f.fecha, servicio: f.servicio.slice(0, 300), origen: f.origen ?? 'paciente', ars: f.ars ?? null,
  cantidad: f.cantidad, base: f.base, insumos: f.descontado, honorario: f.actual, motivo: f.motivo, ajuste: !!f.ajuste, excluida: !!f.excluida,
});

export async function calcularMesHonorarios(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const { mes, medico_id = 0 } = validar(calcularMesSchema, i);
  const hoy = hoyRD(), desde = `${mes}-01`, fin = finDeMes(mes);
  if (desde > hoy) throw new HttpError(400, 'Ese mes todavía no empieza.', 'mes');
  const hasta = fin < hoy ? fin : hoy, estado = fin < hoy ? 'calculada' : 'borrador', atras = `${menosMeses(mes, ATRAS)}-01`;
  const [partes, ra, tasa] = await Promise.all([partesCobradas(atras, hasta, medico_id), reglasYAcuerdos(atras, hasta), tasaRetencion(hoy)]);
  const r = await tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(4181)');
    const filtro = medico_id ? 'AND l.medico_id = :med' : '';
    const [existentes, meses, liquidadas] = await Promise.all([
      sel<Ex>(`SELECT l.id::int, l.medico_id::int, l.estado, coalesce((SELECT sum(x.monto) FROM nomina.honorario_liq_lineas x WHERE x.liquidacion_id = l.id
        AND x.tipo = 'ajuste' AND x.deleted_at IS NULL), 0)::float8 AS manuales FROM nomina.honorario_liquidaciones l
        WHERE l.mes = :d::date AND l.estado <> 'anulada' AND l.deleted_at IS NULL ${filtro} FOR UPDATE OF l`, { d: desde, med: medico_id }, c),
      sel<{ medico_id: number; mes: string }>(`SELECT l.medico_id::int, to_char(l.mes, 'YYYY-MM') AS mes FROM nomina.honorario_liquidaciones l
        WHERE l.estado <> 'anulada' AND l.deleted_at IS NULL AND l.mes >= :a::date AND l.mes < :d::date ${filtro}`, { a: atras, d: desde, med: medico_id }, c),
      sel<Liquidada & { medico_id: number }>(`SELECT l.medico_id::int, x.parte, x.clave, x.base::float8 AS base, x.insumos::float8 AS insumos
        FROM nomina.honorario_liq_partes x JOIN nomina.honorario_liquidaciones l ON l.id = x.liquidacion_id
        WHERE NOT x.liberada AND l.estado <> 'anulada' AND l.deleted_at IS NULL AND l.mes <> :d::date AND l.mes >= (:a::date - interval '1 year') ${filtro}`,
        { a: atras, d: desde, med: medico_id }, c),
    ]);
    const ids = [...new Set([...partes.map((x) => x.medico_id), ...existentes.map((x) => x.medico_id)])];
    let hechas = 0, fijas = 0;
    for (const id of ids) {
      const ex = existentes.find((x) => x.medico_id === id);
      if (ex && !['borrador', 'calculada'].includes(ex.estado)) { fijas += 1; continue; }
      const mesesM = new Set(meses.filter((x) => x.medico_id === id).map((x) => x.mes));
      const armadas = armarPartesMes(mes, partes.filter((x) => x.medico_id === id), liquidadas.filter((x) => x.medico_id === id), mesesM);
      const m = ra.medicos.find((x) => x.id === id);
      const pm = produccionMedico({ medico_id: id, nombre: m?.nombre ?? `Médico #${id}`, especialidad_id: m?.especialidad_id ?? null, estudios: armadas }, ra);
      if (!ex && !pm.filas.some((f) => f.actual !== 0)) continue;
      const a = ra.acuerdos.find((x) => x.medico_id === id && vigenteEn(x, hasta));
      const suma = (aj: boolean) => pm.filas.filter((f) => !!f.ajuste === aj).reduce((t, f) => t + f.actual, 0);
      const persona = a?.persona ?? 'fisica';
      const t = totalesLiqHonorario({ produccion: suma(false), ajustes_previos: suma(true), minimo: a?.minimo_mes ?? null, manuales: ex?.manuales ?? 0, persona, tasa });
      const v = { ...t, med: id, d: desde, h: hasta, estado, persona, rnc: a?.rnc ?? null, emite: a?.emite_comprobante ?? false, u: q.uid };
      const SET = `hasta = :h, estado = :estado, persona = :persona, rnc = :rnc, emite_comprobante = :emite, produccion = :produccion,
        ajustes_previos = :ajustes_previos, minimo = :minimo, complemento = :complemento, manuales = :manuales, bruto = :bruto,
        retencion_pct = :retencion_pct, retencion = :retencion, neto = :neto, calculada_por = :u, calculada_en = now()`;
      let lid = ex?.id ?? 0;
      if (lid) {
        await ej(`UPDATE nomina.honorario_liquidaciones SET ${SET} WHERE id = :lid`, { ...v, lid }, c);
        await ej(`DELETE FROM nomina.honorario_liq_partes WHERE liquidacion_id = :lid`, { lid }, c);
      } else {
        lid = (await uno<{ id: number }>(`INSERT INTO nomina.honorario_liquidaciones (medico_id, mes, hasta) VALUES (:med, :d, :h) RETURNING id::int AS id`, v, c))!.id;
        await ej(`UPDATE nomina.honorario_liquidaciones SET ${SET} WHERE id = :lid`, { ...v, lid }, c);
      }
      await ej(`INSERT INTO nomina.honorario_liq_partes (liquidacion_id, parte, clave, fecha, servicio, origen, ars, cantidad, base, insumos, honorario, motivo, ajuste, excluida)
        SELECT :lid, x.parte, x.clave, x.fecha, x.servicio, x.origen, x.ars, x.cantidad, x.base, x.insumos, x.honorario, x.motivo, x.ajuste, x.excluida
        FROM json_to_recordset(:j::json) AS x(parte text, clave text, fecha date, servicio text, origen text, ars text, cantidad numeric, base numeric,
          insumos numeric, honorario numeric, motivo text, ajuste boolean, excluida boolean)`, { lid, j: JSON.stringify(pm.filas.map(fila)) }, c);
      hechas += 1;
    }
    return { hechas, fijas };
  });
  await registrarLog(q.uid, 'calcular_liquidaciones_honorarios', M, `Calculó ${r.hechas} liquidaciones de honorarios de ${nombreMesLiq(mes)}`, p,
    { referencia: medico_id || undefined, nuevos: { mes, medico_id: medico_id || null, estado } });
  const nada = !r.hechas && !r.fijas;
  return {
    mensaje: nada ? `No hay honorarios que liquidar en ${nombreMesLiq(mes)}.`
      : `${r.hechas} ${r.hechas === 1 ? 'liquidación calculada' : 'liquidaciones calculadas'}${estado === 'borrador' ? ' en borrador (el mes no ha terminado)' : ''}.`
        + (r.fijas ? ` ${r.fijas} ya ${r.fijas === 1 ? 'estaba aprobada' : 'estaban aprobadas'} y no se tocaron.` : ''),
  };
}

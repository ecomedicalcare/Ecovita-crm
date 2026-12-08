import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { estadoCobro } from '../ventas/estadoCobro';
import { err } from '../ventas/comun';

/**
 * fin-13c · Anular la factura (cualquier origen), la nota de crédito total o la de una línea completa anula sus órdenes,
 * dentro de la transacción de quien llama (H4, H11; `docs/auditoria/flujo-6-clinico.md` §6):
 * - sin informe firmado: la orden queda «anulada», su estudio PACS «cancelado» y su evaluación «anulado» (el borrador
 *   se conserva como dato, H5);
 * - con informe firmado: el informe no se borra y la orden sigue «informado»; `estadoCobro` da «anulado» y no se entrega.
 *   Se le deja una tarea al médico firmante.
 * Si el reclamo a la ARS se anula (la cita dejó de estar completada), sus órdenes de la ARS también.
 */
export type Alcance = { factura: number } | { lineas: number[] } | { arsCita: number } | { porFacturarCita: number } | { ordenes: number[] };
export interface OrdenesAnuladas { anuladas: string[]; firmadas: string[] }

type Orden = { id: number; paciente: number | null; cita: number | null; pacs: string | null; pacs_firmado: boolean; med_pacs: number | null;
  eva: string | null; eva_firmada: boolean; med_eva: number | null };

/** Las líneas cuya nota de crédito ya cubre todo su total (la parcial por monto no anula la orden). */
async function lineasAcreditadas(t: Cliente, lineas: number[]): Promise<number[]> {
  if (!lineas.length) return [];
  return (await sel<{ id: number }>(`SELECT l.id::int AS id FROM ventas.lineas l WHERE l.id = ANY(:ids::bigint[])
      AND (SELECT coalesce(sum(n.total), 0) FROM ventas.lineas n JOIN ventas.documentos d ON d.id = n.documento_id
           WHERE n.linea_origen_id = l.id AND d.tipo = 'nota_credito' AND d.estado <> 'anulada' AND d.deleted_at IS NULL) >= l.total - 0.005`, { ids: lineas }, t)).map((x) => x.id);
}

export async function anularOrdenes(t: Cliente, a: Alcance, motivo: string, uid: number): Promise<OrdenesAnuladas> {
  const r: OrdenesAnuladas = { anuladas: [], firmadas: [] };
  const lineas = 'lineas' in a ? await lineasAcreditadas(t, a.lineas) : [];
  const donde = 'factura' in a ? 'o.factura_id = :f' : 'lineas' in a ? 'o.factura_linea_id = ANY(:ls::bigint[])' : 'ordenes' in a ? 'o.id = ANY(:os::bigint[])'
    : 'porFacturarCita' in a ? 'o.cita_id = :c AND o.por_facturar' : `o.cita_id = :c AND o.origen = 'ars'`;
  if ('lineas' in a && !lineas.length) return r;
  const os = await sel<Orden>(`SELECT o.id::int AS id, o.paciente_id::int AS paciente, o.cita_id::int AS cita,
      e.numero_estudio AS pacs, coalesce(e.estado IN ('informado', 'entregado'), false) AS pacs_firmado, m.usuario_id::int AS med_pacs,
      v.codigo AS eva, coalesce(v.estado = 'finalizado', false) AS eva_firmada, coalesce(v.firmado_por, v.medico_usuario_id)::int AS med_eva
    FROM clinico.ordenes o LEFT JOIN pacs.estudios e ON e.orden_id = o.id AND e.deleted_at IS NULL LEFT JOIN clinico.medicos m ON m.id = e.medico_interpreta_id
      LEFT JOIN clinico.evaluaciones v ON v.orden_id = o.id AND v.deleted_at IS NULL
    WHERE ${donde} AND o.estado <> 'anulada' ORDER BY o.id FOR UPDATE OF o`,
  { f: 'factura' in a ? a.factura : null, ls: lineas, os: 'ordenes' in a ? a.ordenes : [], c: 'arsCita' in a ? a.arsCita : 'porFacturarCita' in a ? a.porFacturarCita : null }, t);
  const m = motivo.slice(0, 250);
  for (const o of os) {
    const codigo = o.pacs ?? o.eva ?? `orden #${o.id}`;
    if (o.pacs_firmado || o.eva_firmada) {
      r.firmadas.push(codigo);
      await ej(`UPDATE clinico.ordenes SET estado = 'informado' WHERE id = :id AND estado IN ('solicitado', 'en_proceso')`, { id: o.id }, t);
      await avisarMedico(t, o.pacs_firmado ? o.med_pacs : o.med_eva, o, codigo, m, uid);
      continue;
    }
    await ej(`UPDATE clinico.ordenes SET estado = 'anulada', anulada_en = now(), anulada_por = :u, motivo_anulacion = :m WHERE id = :id`, { id: o.id, u: uid || null, m }, t);
    await ej(`UPDATE pacs.estudios SET estado = 'cancelado', actualizado_por = :u, actualizado_en = now(),
        observaciones = concat_ws(' · ', nullif(observaciones, ''), :t::text) WHERE orden_id = :id AND deleted_at IS NULL AND estado NOT IN ('informado', 'entregado', 'cancelado')`,
    { id: o.id, u: uid || null, t: `Cancelado: ${m}` }, t);
    await ej(`UPDATE clinico.evaluaciones SET estado = 'anulado', actualizado_en = now() WHERE orden_id = :id AND deleted_at IS NULL AND estado NOT IN ('finalizado', 'anulado')`, { id: o.id }, t);
    r.anuladas.push(codigo);
  }
  return r;
}

/**
 * D5 + H11 · Nota de crédito por cantidad: por cada unidad acreditada (entera) se anula una orden de la línea, de la unidad
 * más alta a la más baja y sin tocar lo firmado. Las notas por monto no anulan órdenes (la línea completa ya lo hace).
 */
export async function anularUnidades(t: Cliente, lineas: number[], motivo: string, uid: number): Promise<OrdenesAnuladas> {
  const fuera: number[] = [];
  for (const l of lineas) {
    const x = await uno<{ acreditadas: number; anuladas: number }>(`SELECT floor(coalesce((SELECT sum(n.cantidad) FROM ventas.lineas n JOIN ventas.documentos d ON d.id = n.documento_id
        WHERE n.linea_origen_id = :l AND NOT coalesce(n.por_monto, false) AND d.tipo = 'nota_credito' AND d.estado <> 'anulada' AND d.deleted_at IS NULL), 0))::int AS acreditadas,
      (SELECT count(*)::int FROM clinico.ordenes WHERE factura_linea_id = :l AND estado = 'anulada') AS anuladas`, { l }, t);
    const faltan = (x?.acreditadas ?? 0) - (x?.anuladas ?? 0);
    if (faltan <= 0) continue;
    fuera.push(...(await sel<{ id: number }>(`SELECT o.id::int AS id FROM clinico.ordenes o WHERE o.factura_linea_id = :l AND o.estado IN ('solicitado', 'en_proceso')
        AND NOT EXISTS (SELECT 1 FROM pacs.estudios e WHERE e.orden_id = o.id AND e.estado IN ('informado', 'entregado'))
        AND NOT EXISTS (SELECT 1 FROM clinico.evaluaciones v WHERE v.orden_id = o.id AND v.estado = 'finalizado')
      ORDER BY o.unidad DESC LIMIT :n`, { l, n: faltan }, t)).map((o) => o.id));
  }
  return fuera.length ? anularOrdenes(t, { ordenes: fuera }, motivo, uid) : { anuladas: [], firmadas: [] };
}

/** El informe firmado se queda, pero su factura ya no vale: el médico que lo firmó lo sabe por una tarea de hoy. */
async function avisarMedico(t: Cliente, medico: number | null, o: Orden, codigo: string, motivo: string, uid: number) {
  await ej(`INSERT INTO agenda.tareas (titulo, descripcion, fecha, duracion, prioridad, categoria, repetir, compartida, completada, paciente_id, cita_id, asignado_a, creado_por, creado_en)
    VALUES (:titulo, :desc, (now() AT TIME ZONE 'America/Santo_Domingo')::date, 15, 'alta', 'resultados', 'no', :comp, false, :pac, :cita, :asig, :u, now())`, {
    titulo: `Facturación anulada: ${codigo}`.slice(0, 200),
    desc: `El informe ${codigo} ya estaba firmado y su facturación se anuló (${motivo}). El informe se conserva, pero no se entrega al paciente mientras no se facture de nuevo.`,
    comp: !medico, pac: o.paciente, cita: o.cita, asig: medico, u: uid || null }, t);
}

/** H5: lo que se canceló o anuló con su factura no se reabre (para atenderlo hay que facturarlo de nuevo). */
export async function exigirNoAnulado(ordenId: number | null, que: string) {
  if (!ordenId) return;
  const o = await uno<{ estado: string }>(`SELECT estado FROM clinico.ordenes WHERE id = :id`, { id: ordenId });
  const anulada = o?.estado === 'anulada' || (await estadoCobro(ordenId))?.estado === 'anulado';
  if (anulada) throw err(`${que} se anuló con su factura: no se reabre. Para atenderlo, factúralo de nuevo.`, 409, 'orden_anulada');
}

/** El final del mensaje de anular o acreditar: qué se canceló y qué estaba firmado. */
export function textoOrdenes(o: OrdenesAnuladas | null | undefined): string {
  if (!o) return '';
  return `${o.anuladas.length ? ` Se cancelaron sus órdenes clínicas (${o.anuladas.join(', ')}).` : ''}${o.firmadas.length
    ? ` Ojo: ${o.firmadas.join(', ')} ya estaba firmado: el informe queda, no se entrega y se le avisó al médico.` : ''}`;
}

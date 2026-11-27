import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { cobrarVenta } from '../ventas/cobros';
import { err, exigir, type Quien } from '../ventas/comun';
import { emitirVenta } from '../ventas/emitir';
import { guardarVenta } from '../ventas/guardar';
import { emitirNotaCredito } from '../ventas/notaCredito';

/**
 * fin-9d · la ARS paga el lote. Lo que no reconoce de un reclamo (la glosa) va en UNA nota de crédito a la ARS sobre la factura
 * del lote (Carlos, 27-nov: nota de crédito; baja la cuenta por cobrar y el ingreso), y lo que sí paga se cobra a la factura
 * (Ventas › cobrar, con su asiento y su turno). Los reclamos quedan «pagado» o «glosado». Si la ARS está configurada para que
 * la glosa la pague el paciente (`glosa_asume = 'paciente'`), a cada paciente se le hace su factura por lo glosado (queda por
 * cobrar en Ventas).
 */
type Glosa = { reclamo_id: number; monto: number; motivo: string };
const r2 = (n: number) => Math.round(n * 100) / 100;

export async function pagarLote(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para registrar el pago de la ARS.');
  const loteId = Number(i.lote_id) || 0, metodo = String(i.metodo ?? 'transferencia'), referencia = String(i.referencia ?? '').trim().slice(0, 80);
  const glosas: Glosa[] = (Array.isArray(i.glosas) ? (i.glosas as Record<string, unknown>[]) : []).map((g) => ({ reclamo_id: Number(g.reclamo_id) || 0, monto: r2(Number(g.monto) || 0),
    motivo: String(g.motivo ?? '').trim().slice(0, 200) })).filter((g) => g.reclamo_id && g.monto > 0);
  const l = await uno<{ numero: string; estado: string; doc: number; ars: string; asume: string }>(`SELECT l.numero, l.estado, l.documento_id::int AS doc, a.nombre AS ars, a.glosa_asume AS asume
    FROM finanzas.ars_lotes l JOIN finanzas.ars a ON a.id = l.ars_id WHERE l.id = :l`, { l: loteId });
  if (!l) throw err('Ese lote ya no existe.', 404, 'no_encontrado');
  if (!['emitido', 'enviado'].includes(l.estado)) throw err(`Este lote está ${l.estado}: no se le registra otro pago.`, 409, 'estado');
  const rec = await sel<{ id: number; monto: number; estudio: string; pac: number | null; nombre: string }>(`SELECT r.id::int AS id, r.monto::float AS monto, coalesce(ci.estudio, '') AS estudio,
      r.paciente_id::int AS pac, ci.nombre FROM finanzas.ars_reclamos r JOIN agenda.citas ci ON ci.id = r.cita_id WHERE r.lote_id = :l AND r.estado = 'reclamado'`, { l: loteId });
  const porId = new Map(rec.map((x) => [x.id, x]));
  for (const g of glosas) {
    const x = porId.get(g.reclamo_id);
    if (!x) throw err('Una glosa no es de este lote.', 422, 'validacion');
    if (g.monto > x.monto) throw err(`La glosa de ${x.nombre} pasa de lo reclamado (${x.monto.toFixed(2)}).`, 422, 'validacion');
    if (g.motivo.length < 3) throw err(`Escribe el motivo de la glosa de ${x.nombre}.`, 422, 'validacion');
  }
  // 1) Nota de crédito por lo glosado: cada glosa baja la línea de su estudio y monto en la factura del lote
  let nc: { id: number; numero: string } | null = null;
  if (glosas.length) {
    const lineas = await sel<{ id: number; descripcion: string; precio: number }>(`SELECT id::int AS id, descripcion, precio::float AS precio FROM ventas.lineas WHERE documento_id = :d`, { d: l.doc });
    const porLinea = new Map<number, number>();
    for (const g of glosas) {
      const x = porId.get(g.reclamo_id)!, ln = lineas.find((y) => y.descripcion === `Cobertura ARS · ${x.estudio || 'Servicio'}`.slice(0, 300) && Math.abs(y.precio - x.monto) < 0.005);
      if (!ln) throw err(`No se encontró la línea de ${x.estudio} en la factura del lote.`, 409, 'linea');
      porLinea.set(ln.id, r2((porLinea.get(ln.id) ?? 0) + g.monto));
    }
    const r = await emitirNotaCredito(q, { factura_id: l.doc, motivo: `Glosas de ${l.ars} al lote ${l.numero}: ${glosas.map((g) => `${porId.get(g.reclamo_id)!.nombre} (${g.motivo})`).join('; ')}`.slice(0, 200),
      lineas: [...porLinea].map(([linea_id, monto]) => ({ linea_id, monto })) }, p);
    nc = { id: r.id, numero: r.numero };
  }
  // 2) Lo que paga la ARS se cobra a la factura (con su asiento y su turno)
  const saldo = Number((await uno<{ s: number }>('SELECT (total - acreditado - pagado)::float AS s FROM ventas.documentos WHERE id = :d', { d: l.doc }))?.s ?? 0);
  const pago = r2(Number(i.monto ?? saldo));
  if (pago > 0) await cobrarVenta(q, { id: l.doc, monto: pago, metodo, referencia: referencia || `Pago ${l.ars} · ${l.numero}` }, p);
  // 3) Reclamos y lote al día; 4) glosas que paga el paciente: su factura
  const facturas: string[] = [];
  await tx(async (c) => {
    for (const x of rec) {
      const g = glosas.find((y) => y.reclamo_id === x.id);
      await ej(`UPDATE finanzas.ars_reclamos SET estado = :e, glosa = :g, glosa_motivo = :m WHERE id = :id`,
        { e: g && g.monto >= x.monto ? 'glosado' : 'pagado', g: g?.monto ?? 0, m: g?.motivo ?? null, id: x.id }, c);
    }
    await ej(`UPDATE finanzas.ars_lotes SET estado = 'pagado', pagado = :p, glosado = :g, nota_credito_id = :nc WHERE id = :l`,
      { p: pago, g: r2(glosas.reduce((s, g) => s + g.monto, 0)), nc: nc?.id ?? null, l: loteId }, c);
  });
  if (l.asume === 'paciente') for (const g of glosas) {
    const x = porId.get(g.reclamo_id)!;
    if (!x.pac) continue;
    const f = await guardarVenta(q, { tipo: 'factura', cliente: { tipo: 'paciente', id: x.pac, nombre: x.nombre },
      lineas: [{ descripcion: `Glosa de ${l.ars}: ${x.estudio || 'servicio'} (${g.motivo})`.slice(0, 300), cantidad: 1, precio: g.monto, impuesto_tasa: 0 }], notas: `Glosa del lote ${l.numero}` }, p);
    const e = await emitirVenta(q, f.id, p);
    await ej('UPDATE finanzas.ars_reclamos SET glosa_documento_id = :d WHERE id = :id', { d: f.id, id: x.id });
    facturas.push(e.numero ?? String(f.id));
  }
  await registrarLog(q.uid, 'pago_lote_ars', 'finanzas', `Pago del lote ${l.numero} (${l.ars}): cobrado ${pago.toFixed(2)}${nc ? `, glosas en ${nc.numero}` : ''}`, p, { referencia: loteId });
  return { mensaje: `Lote ${l.numero} pagado: RD$ ${pago.toLocaleString('es-DO', { minimumFractionDigits: 2 })} cobrado${nc ? `, glosas en la nota de crédito ${nc.numero}` : ''}${facturas.length ? `; facturas a los pacientes: ${facturas.join(', ')}` : ''}.` };
}

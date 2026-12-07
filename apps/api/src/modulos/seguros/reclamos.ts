import { anularOrdenes } from '../clinico/anular';
import { ej, uno, type Cliente } from '@/lib/pg';
import { nuevoAsiento, periodoDe, revertirAsiento, siguienteNumero } from '../agenda/contab';
import { diario, k } from '../ventas/contab';
import { r2 } from '../tesoreria/comun';

/**
 * Lo que se le reclama a la ARS (fin-9a). Una cita completada con ARS y cobertura deja un reclamo «por reclamar» con su
 * asiento: Debe «ARS por cobrar» (la cuenta de cobros a seguros) · Haber ingresos. La factura del paciente cobra solo su
 * diferencia (`costo_final`); lo de la ARS se le factura por lote con su NCF en fin-9c (Carlos, 27-nov).
 * Se llama en cada cambio de la cita (completar, reabrir, editar, papelera, nota de crédito): si la cita ya no debe reclamo
 * y el suyo sigue «por reclamar», se anula y su asiento se revierte. Uno ya reclamado o pagado no se toca (se ajusta en fin-9d).
 */
type Cita = { estado: string; vivo: boolean; ars: number | null; cobertura: number; pac: number | null; afiliado: string | null; aut: string | null; f: string;
  nombre: string; cta: number | null };

export async function sincronizarReclamo(c: Cliente, citaId: number, uid: number): Promise<{ creado?: number; anulado?: number; aviso?: string } | null> {
  const x = await uno<Cita>(`SELECT ci.estado, ci.deleted_at IS NULL AS vivo, ci.ars_id::int AS ars, ci.cobertura::float AS cobertura, ci.paciente_id::int AS pac,
      ci.ars_afiliado AS afiliado, ci.ars_autorizacion AS aut, to_char(ci.fecha, 'YYYY-MM-DD') AS f, ci.nombre, i.cuenta_venta_id::int AS cta
    FROM agenda.citas ci LEFT JOIN finanzas.items i ON i.id = ci.item_id WHERE ci.id = :id`, { id: citaId }, c);
  if (!x) return null;
  const r = await uno<{ id: number; estado: string; ars: number; monto: number; asiento: number | null }>(`SELECT id::int AS id, estado, ars_id::int AS ars, monto::float AS monto,
      asiento_id::int AS asiento FROM finanzas.ars_reclamos WHERE cita_id = :id AND estado <> 'anulado' FOR UPDATE`, { id: citaId }, c);
  const debe = x.vivo && x.estado === 'completada' && !!x.ars && x.cobertura > 0;
  if (r && debe && r.ars === x.ars && Math.abs(r.monto - x.cobertura) < 0.005) return null; // nada cambió
  let anulado: number | undefined;
  if (r) {
    if (r.estado !== 'por_reclamar') return { aviso: 'El reclamo de esta cita ya se le envió a la ARS: el ajuste se hace en Seguros › Reclamaciones.' };
    if (r.asiento) await revertirAsiento(c, r.asiento, `reclamo ARS #${r.id} anulado (la cita cambió)`, uid);
    await ej(`UPDATE finanzas.ars_reclamos SET estado = 'anulado', anulado_en = now(), motivo_anulacion = :m WHERE id = :id`,
      { id: r.id, m: debe ? 'La cita cambió de ARS o de cobertura' : 'La cita dejó de estar completada' }, c);
    anulado = r.id;
  }
  // fin-13c: sin reclamo vigente, las órdenes que nacieron de la ARS al 100 % se anulan (lo firmado queda y se avisa)
  if (!debe) await anularOrdenes(c, { arsCita: citaId }, 'el reclamo a la ARS se anuló (la cita dejó de estar completada)', uid);
  if (!debe) return anulado ? { anulado } : null;
  const nuevo = (await uno<{ id: number }>(`INSERT INTO finanzas.ars_reclamos (ars_id, cita_id, paciente_id, afiliado, autorizacion, monto, fecha_servicio, creado_por)
    VALUES (:a, :c, :p, :af, :au, :m, :f::date, :u) RETURNING id::int AS id`, { a: x.ars, c: citaId, p: x.pac, af: x.afiliado, au: x.aut, m: r2(x.cobertura), f: x.f, u: uid }, c))!.id;
  // Asiento del ingreso que cubre la ARS (si falta una cuenta o el período está cerrado, queda sin asiento y se avisa)
  const [dia, ars, ing] = [await diario(c), await k('vta_cuenta_cobro_seguro_id'), x.cta || (await k('vta_cuenta_ingresos_id'))];
  if (!dia || !ars || !ing) return { creado: nuevo, anulado, aviso: 'Reclamo sin asiento: falta el diario de ventas, la cuenta de cobros a seguros (ARS por cobrar) o la de ingresos.' };
  const per = await periodoDe(x.f, c);
  if (per.cerrado) return { creado: nuevo, anulado, aviso: `Reclamo sin asiento: el período ${per.nombre} está cerrado.` };
  const txt = `Cobertura ARS de la cita #${citaId} — ${x.nombre}${x.aut ? ` · autorización ${x.aut}` : ''}`.slice(0, 250), monto = r2(x.cobertura);
  const aid = await nuevoAsiento(c, { numero: await siguienteNumero(dia.codigo, c), diario: dia.id, fecha: x.f, periodo: per.id, ref: `ars:${nuevo}`, desc: txt, monto, uid },
    [{ cuenta: ars, debe: monto, haber: 0, desc: txt }, { cuenta: ing, debe: 0, haber: monto, desc: txt }]);
  await ej(`UPDATE finanzas.ars_reclamos SET asiento_id = :aid WHERE id = :id`, { aid, id: nuevo }, c);
  return { creado: nuevo, anulado };
}

import { ej, tx, uno, type Cliente } from '@/lib/pg';
import { sincronizarReclamo } from '../seguros/reclamos';
import type { Peticion } from '../acceso/registro';
import { avisarEstado } from './avisos/disparos';
import { err, exigir, hoyRd, log, pagada, puede, type Quien, facturaVigente } from './comun';
import { clinicoDeCita } from './realizar';
import { exigirFacturaPrimero } from '../clinico/ordenes';
import { HttpError } from '@/lib/http';
import { ordenesSinFactura, sinFacturaDe } from '../clinico/sinFactura';
import { autorInv, consumirCita, devolverCita, textoInv } from '../inventario/consumo';
import { anularOrdenes } from '../clinico/anular';

/** Escrituras de la ronda agenda-1: cambiar estado, flujo de la sala (llegada → atención → deshacer) y volver a llamar. */
type In = Record<string, unknown>;
const ESTADOS = ['pendiente', 'confirmada', 'completada', 'cancelada', 'no_show'];
const etiqueta = (n: number) => `T-${String(n).padStart(2, '0')}`;

async function historial(c: Cliente, citaId: number, uid: number, accion: string, antes: string | null, despues: string | null, comentario: string | null = null) {
  await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_anterior, estado_nuevo, comentario, fecha_cambio)
            VALUES (:c, :u, :a, :e1, :e2, :t, now())`, { c: citaId, u: uid, a: accion, e1: antes, e2: despues, t: comentario }, c);
}

/** `desdeConsulta` (con-3): lo pide el Consultorio, que ya revisó su propio permiso y que la cita es de ese médico. */
export async function cambiarEstado(q: Quien, i: In, p: Peticion, desdeConsulta = false) {
  exigir(desdeConsulta || puede(q, 'puede_cambiar_estado'), 'No tienes permiso para cambiar el estado de las citas.');
  const id = Number(i.id) || 0;
  const estado = String(i.estado ?? '');
  if (!id || !ESTADOS.includes(estado)) throw err('Datos inválidos.');
  const sf = estado === 'completada' ? sinFacturaDe(i.sin_factura) : null; // 13e: urgencia sin factura, con motivo
  let sinFac: number[] = [];
  const r = await tx(async (c) => {
    const prev = await uno<Record<string, unknown>>('SELECT * FROM agenda.citas WHERE id = :id AND deleted_at IS NULL FOR UPDATE', { id }, c);
    if (!prev) throw err('Cita no encontrada.', 404, 'no_encontrado');
    const yaPagada = pagada(prev);
    if (yaPagada && ['cancelada', 'no_show'].includes(estado))
      throw err(`Esta cita ya está cobrada (RD$ ${Number(prev.monto_pagado ?? prev.costo_final ?? 0).toLocaleString('es-DO', { minimumFractionDigits: 2 })}). Primero anula el cobro en el detalle de la cita.`, 409, 'cobrada');
    if (['cancelada', 'no_show'].includes(estado)) { const fv = await facturaVigente(id, c); if (fv) throw err(`Esta cita tiene la factura ${fv} vigente: anúlala primero en Ventas.`, 409, 'factura'); }
    // flu-2 / H15a (Carlos): una cita cobrada no sale de «completada» (sus insumos volverían y el cobro seguiría vigente)
    if (yaPagada && prev.estado === 'completada' && estado !== 'completada')
      throw err('Esta cita ya está cobrada: primero anula el cobro en el detalle de la cita (o en Ventas, si tiene factura).', 409, 'cobrada');
    if (prev.estado === estado) return { prev, yaPagada, ars: null };
    // con-7: quien confirma desde el panel manda el estado que vio; si otra persona lo cambió, no se pisa (no revive una cancelada)
    if (i.desde !== undefined && prev.estado !== i.desde) throw err(`Esta cita ya está ${String(prev.estado).replace('no_show', 'marcada como «no se presentó»')}. Actualiza el panel para ver cómo quedó.`, 409, 'estado');
    if (i.desde === 'confirmada' && estado === 'pendiente' && prev.hora_llegada) throw err('El paciente ya llegó: su cita sigue confirmada.', 409, 'estado');
    // fin-13b / D2: el servicio clínico se completa con su factura; 13e: o «sin factura» con permiso y motivo («Por facturar»)
    if (estado === 'completada') await exigirFacturaPrimero(id, c).catch(async (e: unknown) => {
      if (!sf || !(e instanceof HttpError && e.codigo === 'factura_primero')) throw e;
      exigir(puede(q, 'puede_atender_sin_factura'), 'Para atender sin factura necesitas el permiso «Atender sin factura (urgencias)».');
      sinFac = (await ordenesSinFactura(c, id, q.uid, sf)).ids;
    });
    // Revertir una completada sin cobro: se limpian el método y la cuenta (como el CRM; no hay asiento que cancelar)
    const limpiar = prev.estado === 'completada' && estado !== 'completada' && !yaPagada
      ? ', metodo_pago_id = NULL, cuenta_destino_tipo = NULL, banco_destino_id = NULL, caja_destino_id = NULL' : '';
    await ej(`UPDATE agenda.citas SET estado = :e, fecha_actualizacion = now()${limpiar} WHERE id = :id`, { e: estado, id }, c);
    // fin-13 (cierre): lo atendido sin factura de una cita que deja de estar completada sale de «Por facturar» (anulado)
    if (prev.estado === 'completada' && estado !== 'completada') await anularOrdenes(c, { porFacturarCita: id }, `la cita #${id} dejó de estar completada`, q.uid);
    await historial(c, id, q.uid, 'cambiar_estado', String(prev.estado), estado);
    const ars = await sincronizarReclamo(c, id, q.uid); // fin-9a: completada con ARS → reclamo; si sale de completada, se anula
    return { prev, yaPagada, ars };
  });
  await log(q, 'cambiar_estado_cita', `Cita #${id} → ${estado}`, p, id);
  if (sinFac.length) await log(q, 'atender_sin_factura', `Cita #${id} atendida sin factura${sf!.urgente ? ' (urgente)' : ''}: ${sinFac.length} servicio(s) «Por facturar». Motivo: ${sf!.motivo}`, p, id);
  // I8 (C91): cada orden «Por facturar» queda en la bitácora con su número
  for (const o of sinFac) await log(q, 'orden_sin_factura', `Orden #${o} «Por facturar» de la cita #${id}${sf!.urgente ? ' (urgente)' : ''}. Motivo: ${sf!.motivo}`, p, o);
  // Avisos al paciente por el cambio (agradecimiento, cancelación, «no se presentó»), como el CRM
  const av = await avisarEstado(id, estado, String(r.prev.estado), i.notificar_noshow !== false);
  const sinPaciente = estado === 'completada' && !r.prev.paciente_id;
  // Completada con paciente: sus estudios de imagen pasan a PACS («solicitado»), como el CRM
  // …y si es un certificado o una evaluación, su evaluación médica «solicitada» (evaluacion-4). fin-13b: nacen de la factura
  const { pacs, evaluacion } = estado === 'completada' && r.prev.paciente_id ? await clinicoDeCita(id, Number(r.prev.paciente_id), q.uid, p) : { pacs: [] as string[], evaluacion: null };
  // Inventario (inventario-4): al completar salen los insumos de sus estudios; al dejar de estar completada, vuelven
  const inv = estado === 'completada' && r.prev.estado !== 'completada' ? await consumirCita(id, await autorInv(q.uid), p)
    : r.prev.estado === 'completada' && estado !== 'completada' ? { documentos: await devolverCita(id, await autorInv(q.uid), p), faltantes: [] as string[], devuelto: true } : null;
  return {
    ok: true as const, nuevo_estado: estado, ya_cobrada: r.yaPagada, msg: `Estado cambiado a ${estado.replace('_', '-')}.${sinFac.length ? ` Atendida sin factura: ${sinFac.length} servicio(s) quedan «Por facturar» en Caja.` : ''}${pacs.length ? ` ${pacs.length === 1 ? 'Estudio PACS creado' : 'Estudios PACS creados'}: ${pacs.join(', ')}.` : ''}${evaluacion ? ` Evaluación médica ${evaluacion} solicitada.` : ''}${textoInv(inv)}`, pacs, evaluacion,
    inventario: inv,
    // Completada sin paciente vinculado: el CRM ofrecía registrarlo (se hace en Pacientes › vincular cita)
    sin_paciente: sinPaciente, noshow_email: av.noshow,
    ars_aviso: r.ars?.aviso ?? null, // fin-9a: el reclamo a la ARS quedó sin asiento (falta una cuenta o el período está cerrado)
  };
}

/** Turno del día para una cita: el que ya tiene o el siguiente libre (con candado por día: dos recepcionistas no repiten). */
async function turno(c: Cliente, fecha: string, citaId: number): Promise<number> {
  await c.query('SELECT pg_advisory_xact_lock(4201, $1::int)', [Number(fecha.replace(/-/g, '')) % 2_000_000_000]);
  const ya = await uno<{ turno: number }>('SELECT turno FROM agenda.sala_turnos WHERE fecha = :f AND cita_id = :c', { f: fecha, c: citaId }, c);
  if (ya) return Number(ya.turno);
  const sig = Number((await uno<{ n: number }>('SELECT coalesce(max(turno), 0) + 1 AS n FROM agenda.sala_turnos WHERE fecha = :f', { f: fecha }, c))!.n);
  await ej('INSERT INTO agenda.sala_turnos (fecha, cita_id, turno) VALUES (:f, :c, :t)', { f: fecha, c: citaId, t: sig }, c);
  return sig;
}
async function llamar(c: Cliente, fecha: string, citaId: number, por: string) {
  const t = await turno(c, fecha, citaId);
  const v = await uno<{ veces: number }>('UPDATE agenda.sala_turnos SET veces = veces + 1 WHERE fecha = :f AND cita_id = :c RETURNING veces', { f: fecha, c: citaId }, c);
  await ej('INSERT INTO agenda.sala_llamados (fecha, cita_id, turno, por) VALUES (:f, :c, :t, :p)', { f: fecha, c: citaId, t, p: por.slice(0, 40) }, c);
  return { turno: t, veces: Number(v?.veces ?? 1) };
}
const porQuien = async (uid: number) => (await uno<{ n: string }>('SELECT nombre AS n FROM seguridad.usuarios WHERE id = :u', { u: uid }))?.n ?? '';

export async function flujo(q: Quien, i: In, p: Peticion, desdeConsulta = false) {
  exigir(desdeConsulta || puede(q, 'puede_cambiar_estado'), 'No tienes permiso para mover la sala de espera.');
  const id = Number(i.id) || 0;
  const paso = String(i.paso ?? '');
  if (!id || !['llegada', 'atencion', 'deshacer'].includes(paso)) throw err('Datos inválidos.');
  const hoy = hoyRd();
  const por = await porQuien(q.uid);
  const r = await tx(async (c) => {
    const x = await uno<Record<string, unknown>>(`SELECT id, coalesce(nullif(trim(nombre), ''), nullif(trim(concat_ws(' ', paciente_nombre, paciente_apellido)), ''), 'El paciente') AS nombre, estado, fecha::date::text AS dia, hora_llegada, hora_inicio_atencion FROM agenda.citas WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c);
    if (!x) throw err('Cita no encontrada.', 404, 'no_encontrado');
    if (['completada', 'cancelada', 'no_show'].includes(String(x.estado)) && paso !== 'deshacer') throw err(`La cita ya está ${String(x.estado).replace('_', '-')}.`, 409, 'estado');
    // con-7: la llegada es de hoy; un panel que quedó abierto de ayer no marca la cita de otro día
    if (paso === 'llegada' && !desdeConsulta && x.dia !== hoy) throw err('Solo se marca la llegada de las citas de hoy.', 409, 'dia');
    let msg: string;
    if (paso === 'llegada') {
      await ej(`UPDATE agenda.citas SET hora_llegada = coalesce(hora_llegada, now()), estado = CASE WHEN estado = 'pendiente' THEN 'confirmada' ELSE estado END WHERE id = :id`, { id }, c);
      msg = `${x.nombre} está en la sala de espera`;
    } else if (paso === 'atencion') {
      await ej(`UPDATE agenda.citas SET hora_llegada = coalesce(hora_llegada, now()), hora_inicio_atencion = coalesce(hora_inicio_atencion, now()),
                  estado = CASE WHEN estado = 'pendiente' THEN 'confirmada' ELSE estado END WHERE id = :id`, { id }, c);
      msg = `${x.nombre} pasó a atención`;
    } else if (i.quita === 'llegada') {
      // con-7: el «Deshacer» del panel quita justo la llegada que marcó; si ya pasó a atención, no la toca
      if (x.hora_inicio_atencion) throw err(`${x.nombre} ya pasó a atención: la llegada no se puede deshacer.`, 409, 'estado');
      await ej(`UPDATE agenda.citas SET hora_llegada = NULL${i.volver === 'pendiente' && x.estado === 'confirmada' ? ", estado = 'pendiente'" : ''} WHERE id = :id`, { id }, c);
      msg = 'Se quitó la llegada';
    } else {
      await ej(x.hora_inicio_atencion ? 'UPDATE agenda.citas SET hora_inicio_atencion = NULL WHERE id = :id' : 'UPDATE agenda.citas SET hora_llegada = NULL WHERE id = :id', { id }, c);
      msg = 'Se deshizo el último paso';
    }
    await historial(c, id, q.uid, `sala_${paso}`, String(x.estado), null);
    let t: { turno: number; veces: number | null } | null = null;
    if (x.dia === hoy && paso === 'llegada') t = { turno: await turno(c, hoy, id), veces: null };
    else if (x.dia === hoy && paso === 'atencion') t = x.hora_inicio_atencion ? { turno: await turno(c, hoy, id), veces: null } : await llamar(c, hoy, id, por); // un 2.º clic no vuelve a llamar
    return { msg, t };
  });
  await log(q, 'flujo_cita', `Cita #${id}: ${paso}`, p, id);
  return { ok: true as const, msg: r.t ? `${r.msg} · turno ${etiqueta(r.t.turno)}` : r.msg, turno: r.t ? etiqueta(r.t.turno) : null, llamados: r.t?.veces ?? null };
}

/** «Volver a llamar» a la pantalla (6 s mínimo entre dos llamados al mismo paciente). */
export async function volverALlamar(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_cambiar_estado'), 'No tienes permiso para llamar pacientes.');
  const id = Number(i.id) || 0;
  const hoy = hoyRd();
  const por = await porQuien(q.uid);
  const r = await tx(async (c) => {
    const x = await uno<Record<string, unknown>>(`SELECT nombre, estado, fecha::date::text AS dia, hora_llegada FROM agenda.citas WHERE id = :id AND deleted_at IS NULL`, { id }, c);
    if (!x) throw err('Cita no encontrada.', 404, 'no_encontrado');
    if (x.dia !== hoy) throw err('Solo se puede llamar a pacientes de hoy.');
    if (!['pendiente', 'confirmada'].includes(String(x.estado))) throw err(`La cita ya está ${String(x.estado).replace('_', '-')}.`, 409, 'estado');
    if (!x.hora_llegada) throw err('Primero marca la llegada del paciente.');
    const rec = await uno('SELECT 1 FROM agenda.sala_llamados WHERE fecha = :f AND cita_id = :c AND creado_en > now() - interval \'6 seconds\'', { f: hoy, c: id }, c);
    if (rec) throw err('Ya se está llamando a este paciente. Espera unos segundos.', 429, 'espera');
    return { nombre: String(x.nombre), ...(await llamar(c, hoy, id, por)) };
  });
  await log(q, 'llamar_paciente', `Cita #${id}: llamado ${r.veces} en la pantalla`, p, id);
  return { ok: true as const, turno: etiqueta(r.turno), llamados: r.veces, msg: `Llamando a ${r.nombre} (${etiqueta(r.turno)})${r.veces > 1 ? ` · ${r.veces}.º llamado` : ''}` };
}

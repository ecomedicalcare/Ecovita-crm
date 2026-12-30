import { uno, type Cliente } from '@/lib/pg';
import { cfgNum, cfgTexto } from '../acceso/config';
import { despachar, encolar } from './cola';

/**
 * Eventos de Ventas para los avisos (av-3). Cada función se llama DENTRO de la transacción que hace el hecho (cobro,
 * anulación, nota de crédito, descuento): si se deshace, no hay aviso. Nunca lanza hacia quien cobra: un fallo al
 * armar el aviso solo se anota en la consola. Privacidad (auditoría PRI, Ley 172-13): ni el paciente, ni el estudio, ni el
 * motivo escrito a mano salen del CRM: el aviso se ve con el celular bloqueado; el detalle está en Ecognia con su permiso. Umbrales del plan §4.5, ajustables en Configuración (claves avisos_*).
 */
const ZONA = 'America/Santo_Domingo';
const METODO: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia', cheque: 'Cheque', seguro: 'Seguro médico', otro: 'Otro' };
const rd = (n: number, moneda = 'DOP') => `${moneda === 'DOP' ? 'RD$' : moneda} ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const quien = (col: string) => `coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ${col}), '')`;

/** Un punto de guardado: si el SQL del aviso falla, PostgreSQL no deja la transacción del cobro abortada. */
const seguro = async (t: Cliente, nombre: string, fn: () => Promise<void>) => {
  await t.query('SAVEPOINT aviso');
  try { await fn(); await t.query('RELEASE SAVEPOINT aviso'); } catch (e) {
    await t.query('ROLLBACK TO SAVEPOINT aviso').catch(() => undefined);
    console.error(`[avisos] ${nombre}:`, (e as Error).message);
  }
};

/** Despacha lo encolado sin hacer esperar a nadie (después de la transacción). La tarea programada reintenta. */
export const despacharLuego = () => { void despachar().catch((e: unknown) => console.error('[avisos] despachar:', (e as Error).message)); };

/** Fuera del horario de avisos (por defecto 7:00 a 20:00 de Santo Domingo). */
async function fueraDeHorario(hhmm: string) {
  const desde = (await cfgTexto('avisos_horario_desde', '07:00')).slice(0, 5), hasta = (await cfgTexto('avisos_horario_hasta', '20:00')).slice(0, 5);
  return hhmm < desde || hhmm >= hasta;
}

export async function avisarCobro(t: Cliente, cobroId: number) {
  await seguro(t, 'cobro', async () => {
    const c = await uno<{ monto: number; metodo: string; moneda: string; hora: string; cliente: string; cajero: string; doc: string; documento_id: number }>(`SELECT c.monto::float AS monto, c.metodo,
        d.moneda, to_char(c.fecha AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora, d.cliente_nombre AS cliente, ${quien('c.creado_por')} AS cajero,
        coalesce(d.ncf, d.numero, '') AS doc, d.id::int AS documento_id
      FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.id = :id`, { id: cobroId }, t);
    if (!c) return;
    const grande = c.metodo === 'efectivo' && c.monto >= (await cfgNum('avisos_umbral_efectivo', 20000, 0, 10_000_000));
    const tarde = await fueraDeHorario(c.hora);
    const nota = [grande && 'efectivo grande', tarde && 'fuera de horario'].filter(Boolean).join(', ');
    await encolar({
      eventoId: `cobro:${cobroId}`, tema: 'cobros', irregular: !!nota,
      titulo: `${nota ? '⚠️' : '💵'} Cobro ${rd(c.monto, c.moneda)} · ${METODO[c.metodo] ?? c.metodo}`,
      cuerpo: `${c.hora} · cobró ${c.cajero || '—'} · ${c.doc}${nota ? ` · ${nota}` : ''}`,
      url: '/en-vivo', datos: { documento_id: c.documento_id, monto: c.monto, metodo: c.metodo },
    }, t);
  });
}

export async function avisarCobroAnulado(t: Cliente, cobroId: number) {
  await seguro(t, 'cobro anulado', async () => {
    const c = await uno<{ monto: number; numero: string; motivo: string; por: string; hora: string; doc: string }>(`SELECT c.monto::float AS monto, c.numero, coalesce(c.motivo_anulacion, '') AS motivo,
        ${quien('c.anulado_por')} AS por, to_char(c.anulado_en AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora, coalesce(d.ncf, d.numero, '') AS doc
      FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.id = :id`, { id: cobroId }, t);
    if (!c) return;
    await encolar({ eventoId: `cobro-anulado:${cobroId}`, tema: 'anulaciones', irregular: true, titulo: `↩️ Cobro anulado ${rd(c.monto)}`,
      cuerpo: `${c.numero} de ${c.doc} · por ${c.por || '—'} · ${c.hora}`, url: '/en-vivo' }, t);
  });
}

export async function avisarVentaAnulada(t: Cliente, docId: number) {
  await seguro(t, 'venta anulada', async () => {
    const d = await uno<{ total: number; doc: string; motivo: string; por: string; hora: string; cliente: string }>(`SELECT total::float AS total, coalesce(ncf, numero, '') AS doc,
        coalesce(motivo_anulacion, '') AS motivo, ${quien('anulada_por')} AS por, to_char(anulada_en AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora, cliente_nombre AS cliente
      FROM ventas.documentos WHERE id = :id`, { id: docId }, t);
    if (!d) return;
    await encolar({ eventoId: `venta-anulada:${docId}`, tema: 'anulaciones', irregular: true, titulo: `🚫 Factura anulada ${rd(d.total)}`,
      cuerpo: `${d.doc} · por ${d.por || '—'} · ${d.hora}`, url: '/en-vivo' }, t);
  });
}

export async function avisarNotaCredito(t: Cliente, notaId: number, motivo: string) {
  await seguro(t, 'nota de crédito', async () => {
    const n = await uno<{ total: number; doc: string; origen: string; por: string; hora: string }>(`SELECT n.total::float AS total, coalesce(n.ncf, n.numero, '') AS doc,
        coalesce(f.ncf, f.numero, '') AS origen, ${quien('n.creado_por')} AS por, to_char(n.creado_en AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora
      FROM ventas.documentos n LEFT JOIN ventas.documentos f ON f.id = n.documento_origen_id WHERE n.id = :id`, { id: notaId }, t);
    if (!n) return;
    await encolar({ eventoId: `nota:${notaId}`, tema: 'anulaciones', irregular: true, titulo: `↩️ Nota de crédito ${rd(n.total)}`,
      cuerpo: `${n.doc} sobre ${n.origen || '—'} · por ${n.por || '—'} · ${n.hora}`, url: '/en-vivo' }, t);
  });
}

/** Descuento o precio cambiado en una cita (Agenda). Irregular si pasa el umbral (por defecto 10 %). */
export async function avisarDescuento(t: Cliente, citaId: number, uid: number, original: number, final: number, cambios: string[]) {
  await seguro(t, 'descuento', async () => {
    const pct = original > 0 ? Math.round(((original - final) / original) * 100) : 0;
    if (pct <= 0 && !cambios.length) return;
    const u = await uno<{ por: string; paciente: string }>(`SELECT ${quien(':u')} AS por, coalesce(c.nombre, '') AS paciente FROM agenda.citas c WHERE c.id = :c`, { u: uid, c: citaId }, t);
    const umbral = await cfgNum('avisos_umbral_descuento', 10, 0, 100);
    await encolar({ eventoId: `descuento:${citaId}:${original}:${final}:${cambios.join('|').slice(0, 80)}`, tema: 'anulaciones', irregular: pct >= umbral || cambios.length > 0,
      titulo: pct > 0 ? `🏷️ Descuento de ${pct} % (${rd(original - final)})` : '🏷️ Precio cambiado en una cita',
      cuerpo: `por ${u?.por || '—'} · ${rd(original)} → ${rd(final)}${cambios.length ? ` · ${cambios.length} ${cambios.length === 1 ? 'precio cambiado' : 'precios cambiados'}` : ''}`, url: `/agenda?cita=${citaId}` }, t);
  });
}

/** Turno de caja cerrado (o su diferencia aprobada). Con diferencia de RD$ 1 o más, llega al momento aunque se pida en el cierre. */
export async function avisarCaja(t: Cliente, numero: string, cajero: number, total: number, dif: number, estado: string, aprobo?: number) {
  await seguro(t, 'caja', async () => {
    const u = await uno<{ cajero: string; aprobo: string }>(`SELECT ${quien(':c')} AS cajero, ${quien(':a')} AS aprobo`, { c: cajero, a: aprobo ?? null }, t);
    const hay = Math.abs(dif) >= 1;
    const titulo = aprobo ? `✅ Diferencia aprobada en ${numero}` : `${hay ? '⚠️' : '🧾'} Caja ${numero} cerrada${hay ? ` con ${dif > 0 ? 'sobrante' : 'faltante'} de ${rd(Math.abs(dif))}` : ''}`;
    await encolar({ eventoId: `caja:${numero}:${aprobo ? 'aprobada' : 'cerrada'}:${Date.now()}`, tema: 'caja', irregular: hay || !!aprobo, titulo,
      cuerpo: `${u?.cajero || '—'} · cobrado ${rd(total)}${estado === 'por_aprobar' ? ' · pasa la tolerancia, falta que un supervisor lo apruebe' : ''}${aprobo ? ` · aprobó ${u?.aprobo || '—'}` : ''}`, url: '/en-vivo' }, t);
  });
}

/** Cobro de una cita en la Agenda sin factura (con factura, el aviso sale del cobro de Ventas: no se repite). */
export async function avisarCobroCita(t: Cliente, citaId: number, metodo: string, uid: number) {
  await seguro(t, 'cobro de cita', async () => {
    const c = await uno<{ monto: number; hora: string; cajero: string }>(`SELECT coalesce(monto_pagado, costo_final, 0)::float AS monto,
        to_char(now() AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora, ${quien(':u')} AS cajero FROM agenda.citas WHERE id = :c`, { c: citaId, u: uid }, t);
    if (!c) return;
    const grande = metodo === 'efectivo' && c.monto >= (await cfgNum('avisos_umbral_efectivo', 20000, 0, 10_000_000));
    const nota = [grande && 'efectivo grande', (await fueraDeHorario(c.hora)) && 'fuera de horario'].filter(Boolean).join(', ');
    await encolar({ eventoId: `cobro-cita:${citaId}:${Date.now()}`, tema: 'cobros', irregular: !!nota,
      titulo: `${nota ? '⚠️' : '💵'} Cobro ${rd(c.monto)} · ${METODO[metodo] ?? metodo}`,
      cuerpo: `${c.hora} · cobró ${c.cajero || '—'} · cita sin factura${nota ? ` · ${nota}` : ''}`, url: '/en-vivo', datos: { cita_id: citaId, monto: c.monto, metodo } }, t);
  });
}

/** Cobro de una cita anulado en la Agenda (devolución de dinero). */
export async function avisarCobroCitaAnulado(t: Cliente, citaId: number, monto: number, uid: number) {
  await seguro(t, 'cobro de cita anulado', async () => {
    const u = await uno<{ por: string; hora: string }>(`SELECT ${quien(':u')} AS por, to_char(now() AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora`, { u: uid }, t);
    await encolar({ eventoId: `cobro-cita-anulado:${citaId}:${Date.now()}`, tema: 'anulaciones', irregular: true, titulo: `↩️ Cobro de cita anulado ${rd(monto)}`,
      cuerpo: `por ${u?.por || '—'} · ${u?.hora ?? ''}`, url: '/en-vivo' }, t);
  });
}

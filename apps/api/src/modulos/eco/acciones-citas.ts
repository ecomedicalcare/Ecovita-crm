import type { HechoEco, PedidoEco } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgBool } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { ahoraRd, duraciones, err, facturaVigente, hoyRd, pagada, type Quien } from '../agenda/comun';
import { SQL_DUR, SQL_MEDS, SQL_RECS, conflicto, disponibilidad, primerHueco, revisarHorario } from '../agenda/disponibilidad';
import { cambiarEstado } from '../agenda/escribir';
import { eliminarCita, moverCita } from '../agenda/guardar';
import { SQL_CITAS, TOPE, aEsaHora, citaPorId, cuando, cual, deEsaPersona, decir, falta, filasCita, h12, irAgenda, permite, proponerla, type Cita, type Cuerpo } from './acciones-comun';
import { decirDia } from './fechas';
import { claves } from './ordenes';
import type { OrdenCita } from './ordenes-citas';

/**
 * eco-13 · Mover y cancelar una cita, y lo que comparten con crearla: encontrar la hora libre. Nunca agenda encima de otra ni fuera
 * de horario (un sobrecupo se hace en la Agenda), y si el paciente va a recibir un aviso, la propuesta lo dice antes.
 */
type Mover = Extract<PedidoEco, { que: 'cita_mover' }>;
type Cancelar = Extract<PedidoEco, { que: 'cita_cancelar' }>;
interface Espacio { dur: number; medico: number | null; meds: number[]; recs: number[]; excluir: number | null }

/** ¿Cabe a esa hora? El motivo, o null si está libre. */
export async function porQueNo(fecha: string, hora: string, e: Espacio): Promise<string | null> {
  if (`${fecha} ${hora}` < ahoraRd().slice(0, 16)) return 'Ese momento ya pasó';
  const ini = `${fecha} ${hora}:00`, choque = await conflicto(ini, e.dur, e.meds, e.excluir, undefined, e.recs);
  if (choque) return choque.recurso ? `${choque.recurso} ya está ocupado a esa hora` : 'Ya hay otra cita a esa hora';
  return revisarHorario(ini, e.dur, e.meds);
}
const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
/** Las horas libres más cercanas a la pedida; si ese día no queda ninguna, las primeras que haya después. */
export async function horasLibres(fecha: string | null, hora: string | null, e: Espacio): Promise<{ fecha: string; hora: string }[]> {
  const hoy = hoyRd(), dia = fecha && fecha >= hoy ? fecha : hoy;
  const libres = (await disponibilidad(dia, e.dur, e.medico, e.excluir, e.recs)).slots.filter((s) => s.disponible).map((s) => ({ fecha: dia, hora: s.hora }));
  if (fecha && libres.length) return (hora ? [...libres].sort((a, b) => Math.abs(minutos(a.hora) - minutos(hora)) - Math.abs(minutos(b.hora) - minutos(hora))).slice(0, TOPE).sort((a, b) => a.hora.localeCompare(b.hora)) : libres.filter((_, i) => i % Math.ceil(libres.length / TOPE) === 0));
  const p = await primerHueco(dia, e.dur, e.medico, e.excluir, e.recs);
  return p.encontrado ? [p.primero!, ...p.opciones!] : [];
}
/** Falta la hora, o la que dijo no sirve: se pregunta con las que sí están libres. */
export async function pedirHora<P extends Extract<PedidoEco, { que: 'cita_crear' | 'cita_mover' }>>(p: P, titulo: string, e: Espacio, motivo: string | null): Promise<Cuerpo> {
  const libres = await horasLibres(p.fecha, motivo ? p.hora : null, e), mismoDia = libres.length && p.fecha && libres[0]!.fecha === p.fecha;
  const texto = motivo ? `${motivo} (${cuando(p.fecha!, p.hora).replace(/^./, (x) => x.toLowerCase())}).` : p.fecha ? `¿A qué hora ${p.fecha === hoyRd() ? 'hoy' : `el ${decirDia(p.fecha)}`}?` : 'Dime el día y la hora.';
  const sigue = !libres.length ? 'No encontré horas libres en los próximos 45 días.' : mismoDia ? 'Estas están libres ese día. Elige una o dime otra.' : `${p.fecha ? 'Ese día no queda ninguna libre. ' : ''}Estas son las próximas libres. Elige una o dime otra.`;
  return falta(titulo, `${texto} ${sigue}`, { ...p, hora: null, fecha: motivo && !mismoDia ? null : p.fecha }, libres.map((l) => ({ txt: mismoDia ? h12(l.hora) : cuando(l.fecha, l.hora), pedido: { ...p, ...l } })));
}

async function espacioDe(id: number): Promise<Espacio> {
  const d = await duraciones();
  const r = await uno<{ dur: number; medico: number | null; meds: number[]; recs: number[] }>(`SELECT (${SQL_DUR})::int AS dur, c.medico_id::int AS medico, ${SQL_MEDS}::int[] AS meds, ${SQL_RECS}::int[] AS recs FROM agenda.citas c WHERE c.id = :id`, { id, extra: d.extra, glob: d.duracion });
  return { dur: Number(r?.dur ?? d.duracion), medico: r?.medico ?? null, meds: r?.meds ?? [], recs: r?.recs ?? [], excluir: id };
}

/** Las citas que se pueden tocar: por venir (o de hoy) y sin atender. */
export async function ordenCita(o: Extract<OrdenCita, { cual: unknown }>, contexto?: number): Promise<Cuerpo> {
  const mueve = o.que === 'cita_mover', TIT = mueve ? 'Mover una cita' : 'Cancelar una cita', hoy = hoyRd(), k = o.cual;
  const EJ = mueve ? '«mueve la cita de Rosa Pérez para el jueves a las 3»' : '«cancela la cita de Rosa Pérez del jueves»';
  const pedido = (id: number): PedidoEco => (mueve ? { que: 'cita_mover', id, fecha: o.a.fecha, hora: o.a.hora } : { que: 'cita_cancelar', id });
  if (o.a.vaga) return decir(TIT, `Dime el día exacto. Por ejemplo: ${EJ}.`);
  if (o.este) return contexto ? proponerCita(pedido(contexto) as Mover | Cancelar) : decir(TIT, `Dime de quién es la cita. Por ejemplo: ${EJ}.`);
  if (k.vaga) return decir(TIT, `Dime de qué día es la cita. Por ejemplo: ${EJ}.`);
  const dicho = claves(k.resto), abrir = { acciones: [irAgenda(k.fecha ?? hoy)] };
  if (k.fecha && k.fecha < hoy) return decir(TIT, 'Ese día ya pasó.', abrir);
  // Sin nombre ni día, es una de hoy
  const dia = k.fecha ?? (dicho.length || o.proxima ? null : hoy);
  let l = (await sel<Cita>(`${SQL_CITAS} AND c.estado IN ('pendiente', 'confirmada') AND c.fecha >= :d::date ${dia ? 'AND c.fecha < :d::date + 1' : ''} ORDER BY c.fecha, c.id LIMIT 1000`, { d: dia ?? hoy })).map((c) => ({ ...c, id: Number(c.id) }));
  if (k.hora) l = aEsaHora(l, k.hora, k.sinTurno);
  l = deEsaPersona(l, k.resto);
  if (o.proxima && !k.hora) { const ahora = ahoraRd().slice(0, 16); l = l.filter((c) => `${c.dia} ${c.hora}` >= ahora).slice(0, 1); }
  if (!l.length) return decir(TIT, `No encontré una cita pendiente o confirmada así${dia ? ` para ${dia === hoy ? 'hoy' : `el ${decirDia(dia)}`}` : ' de hoy en adelante'}.`, abrir);
  if (l.length === 1) return proponerCita(pedido(l[0]!.id) as Mover | Cancelar);
  return cual(`Hay varias citas. ¿Cuál ${mueve ? 'muevo' : 'cancelo'}?${l.length > TOPE ? ` Son ${l.length}; estas son las primeras. Si no está, dime el nombre y el día.` : ''}`, l.slice(0, TOPE).map((c) => ({ txt: `${cuando(c.dia, c.hora)} · ${c.nombre}`, pedido: pedido(c.id) })));
}

/** A quién le llega que se canceló: es lo mismo que hace la Agenda al cancelarla. */
async function avisoCancelar(id: number): Promise<string | null> {
  if (!(await cfgBool('send_cancellation', true))) return null;
  const c = await uno<{ email: string | null; telefono: string | null }>('SELECT email, telefono FROM agenda.citas WHERE id = :id', { id });
  const por = [...(c?.email ? ['correo'] : []), ...(c?.telefono && (await cfgBool('send_sms', false)) ? ['SMS'] : [])];
  return por.length ? por.join(' y ') : null;
}
const ESTADOS: Record<string, string> = { completada: 'completada', cancelada: 'cancelada', no_show: 'marcada como «no se presentó»' };

export async function proponerCita(p: Mover | Cancelar): Promise<Cuerpo> {
  const c = await citaPorId(p.id), filas = filasCita(c), mueve = p.que === 'cita_mover';
  if (!['pendiente', 'confirmada'].includes(c.estado)) return decir('Esa cita no se puede cambiar', `Ya está ${ESTADOS[c.estado] ?? c.estado}. Ábrela en la Agenda para ver cómo quedó.`, { acciones: [irAgenda(c.dia)] });
  if (!mueve) {
    const x = await uno<Record<string, unknown>>('SELECT * FROM agenda.citas WHERE id = :id', { id: p.id });
    if (x && (pagada(x) || (await facturaVigente(p.id)))) return decir('Esa cita ya está cobrada', 'Para cancelarla, primero hay que anular el cobro. Eso no lo hago yo: ábrela en la Agenda.', { acciones: [irAgenda(c.dia)] });
    const aviso = await avisoCancelar(p.id);
    return proponerla({ pedido: p, titulo: 'Cancelar esta cita', filas: [...filas, { txt: 'Aviso', valor: aviso ? `Al paciente le llega por ${aviso}` : 'No le llega aviso al paciente' }] });
  }
  if (!p.fecha && !p.hora) return pedirHora(p, `¿Para cuándo muevo la cita de ${c.nombre}?`, await espacioDe(p.id), null);
  // Con solo el día sigue a su hora; con solo la hora, el mismo día
  const listo = { ...p, fecha: p.fecha ?? c.dia, hora: p.hora ?? c.hora };
  if (listo.fecha === c.dia && listo.hora === c.hora) return decir('La cita ya está a esa hora', `${c.nombre}: ${cuando(c.dia, c.hora)}.`, { acciones: [irAgenda(c.dia)] });
  const e = await espacioDe(p.id), no = await porQueNo(listo.fecha, listo.hora, e);
  if (no) return pedirHora(listo, 'A esa hora no se puede', e, no);
  return proponerla({ pedido: listo, titulo: 'Mover esta cita', filas: [filas[0]!, { txt: 'Estaba para', valor: cuando(c.dia, c.hora) }, { txt: 'Pasa a', valor: cuando(listo.fecha, listo.hora) }, ...filas.slice(2), { txt: 'Aviso', valor: 'No le llega aviso al paciente' }] });
}

/** La Agenda contesta con un conflicto en vez de fallar: aquí es un «no se pudo», nunca un sobrecupo. */
export const sinChoque = <T extends { ok: boolean; msg: string }>(r: T): T => { if (!r.ok) throw err(`${r.msg} Dime otra hora.`, 409, 'conflicto'); return r; };

export async function hacerCita(q: Quien, x: Mover | Cancelar, p: Peticion): Promise<HechoEco> {
  const c = await citaPorId(x.id), contexto = { cita: x.id };
  if (x.que === 'cita_mover') {
    if (!x.fecha || !x.hora) throw err('Falta el día o la hora.');
    if (`${x.fecha} ${x.hora}` < ahoraRd().slice(0, 16)) throw err('Ese momento ya pasó. Dime otro.');
    sinChoque(await moverCita(q, { id: x.id, fecha: `${x.fecha} ${x.hora}`, avisar: false }, p));
    return { texto: `Listo, moví la cita de ${c.nombre}. ${cuando(x.fecha, x.hora)}.`, accion: irAgenda(x.fecha), deshacer: { que: 'cita_devolver', id: x.id, fecha: c.dia, hora: c.hora }, contexto, voz: `Listo, la moví. ${cuando(x.fecha, x.hora)}` };
  }
  if (c.estado !== 'pendiente' && c.estado !== 'confirmada') throw err('Esa cita ya cambió de estado. Ábrela en la Agenda para ver cómo quedó.', 409, 'estado');
  const aviso = await avisoCancelar(x.id);
  await cambiarEstado(q, { id: x.id, estado: 'cancelada', desde: c.estado }, p);
  return { texto: `Listo, cancelé la cita de ${c.nombre}.${aviso ? ` Al paciente se le avisa por ${aviso}.` : ''}`, accion: irAgenda(c.dia), deshacer: { que: 'cita_reabrir', id: x.id, estado: c.estado, avisado: !!aviso }, contexto, voz: 'Listo, la cancelé.' };
}

export async function deshacerCita(q: Quien, d: { que: 'cita_quitar'; id: number } | { que: 'cita_devolver'; id: number; fecha: string; hora: string } | { que: 'cita_reabrir'; id: number; estado: string; avisado: boolean }, p: Peticion): Promise<string> {
  if (d.que === 'cita_quitar') { await eliminarCita(q, { id: d.id, motivo: 'Eco la creó y se deshizo' }, p); return 'Lo deshice. Esa cita ya no está en la Agenda.'; }
  if (d.que === 'cita_devolver') { sinChoque(await moverCita(q, { id: d.id, fecha: `${d.fecha} ${d.hora}`, avisar: false }, p)); return 'Lo deshice. La cita volvió a su hora de antes.'; }
  // Mientras estuvo cancelada, otra persona pudo ocupar ese espacio
  const c = await citaPorId(d.id), e = await espacioDe(d.id), choque = await conflicto(`${c.dia} ${c.hora}:00`, e.dur, e.meds, d.id, undefined, e.recs);
  if (choque) throw err('Ese horario ya lo ocupó otra cita. Agéndala de nuevo a otra hora.', 409, 'conflicto');
  await cambiarEstado(q, { id: d.id, estado: d.estado, desde: 'cancelada' }, p);
  return `Lo deshice. La cita volvió a la Agenda.${d.avisado ? ' Al paciente ya le había llegado que se canceló: avísale.' : ''}`;
}
export const puedeQuitar = (q: Quien) => permite(q, 'cita_quitar');

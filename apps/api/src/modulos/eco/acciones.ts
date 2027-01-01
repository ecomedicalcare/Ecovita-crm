import { hacerEcoSchema, type ContextoEco, type DeshacerEco, type HechoEco, type PedidoEco } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { ahoraRd, err, exigir, hoyRd, sumarDias, type Quien } from '../agenda/comun';
import { cambiarEstado, flujo } from '../agenda/escribir';
import { SQL_TAREA, fila, obtener, vistaSql } from '../tareas/comun';
import { completar as completarTarea, eliminar, mover } from '../tareas/escribir';
import { SQL_CITAS, TOPE, aEsaHora, citaPorId, cual, cuando, deEsaPersona, decir, filasCita, h12, irAgenda, permite, proponerla, vacio, type Cita, type Cuerpo } from './acciones-comun';
import { deshacerCita, hacerCita, ordenCita, proponerCita } from './acciones-citas';
import { hacerCrear, ordenCrear, proponerCrear } from './acciones-crear';
import { hacerPaciente, proponerPaciente, quitarPaciente } from './acciones-pacientes';
import { crearTarea, hacerTareas, proponerTareas, quitarTareas } from './acciones-tareas';
import { completar, esCuerpo } from './completar';
import { devolver, guardarRecuerdo, olvidar, ordenMemoria, proponerOlvido, proponerRecuerdo } from './memoria';
import { decirDia } from './fechas';
import { claves, type Orden } from './ordenes';
import { normalizar, parecidas } from './texto';

/**
 * eco-6 · Lo que Eco hace por la persona. `proponer` solo lee y enseña lo que haría; `hacer` lo ejecuta cuando la persona
 * toca «Sí, hazlo», con las funciones de Tareas, Agenda y Pacientes (sus permisos, sus reglas y su bitácora). Nunca toca dinero
 * ni lo clínico.
 */
const VER_TAREAS = { tipo: 'ir', ruta: '/tareas', txt: 'Abrir Tareas' } as const;

// ── Tareas ──
async function misTareas(q: Quien) {
  const f = await sel<Record<string, unknown>>(`${SQL_TAREA} WHERE t.deleted_at IS NULL AND NOT coalesce(t.completada, false) AND ${vistaSql(q, 'mias')[1]} ORDER BY t.fecha, t.hora NULLS LAST, t.id LIMIT 300`, { uid: q.uid });
  return f.map((r) => fila(q, r));
}
/** Las que tienen más palabras de las que dijo; perdona una letra. */
export function lasQueSeParecen<T extends { titulo: string }>(lista: readonly T[], dicho: string): T[] {
  const k = claves(dicho);
  if (!k.length) return [];
  const p = lista.map((t) => { const w = normalizar(t.titulo).split(' '); return { t, n: k.filter((x) => w.some((y) => y === x || (x.length > 4 && (y.startsWith(x) || parecidas(x, y))))).length }; });
  const mejor = Math.max(0, ...p.map((x) => x.n));
  return mejor >= k.length / 2 && mejor ? p.filter((x) => x.n === mejor).map((x) => x.t) : [];
}

// ── Confirmar y marcar la llegada ──
async function ordenEstado(o: Extract<Orden, { que: 'cita_confirmar' | 'cita_llegada' }>, contexto?: number): Promise<Cuerpo> {
  const confirma = o.que === 'cita_confirmar', hoy = hoyRd(), dia = o.fecha ?? hoy, TIT = confirma ? 'Confirmar una cita' : 'Marcar la llegada';
  const abrir = { acciones: [irAgenda(dia)] };
  if (o.este) return contexto ? proponer({ que: o.que, id: contexto }) : decir(TIT, 'Dime cuál. Por ejemplo: «confirma la cita de las 10».', abrir);
  if (o.vaga) return decir(TIT, 'Dime el día exacto. Por ejemplo: «confirma la cita de mañana a las 10».');
  if (!confirma && dia !== hoy) return decir(TIT, 'La llegada solo se marca en las citas de hoy.', abrir);
  if (dia < hoy) return decir(TIT, 'Ese día ya pasó.', abrir);
  let l = (await sel<Cita>(`${SQL_CITAS} AND c.fecha >= :d::date AND c.fecha < :d::date + 1 AND ${confirma ? "c.estado = 'pendiente'" : "c.estado IN ('pendiente', 'confirmada') AND c.hora_llegada IS NULL"} ORDER BY c.fecha, c.id LIMIT 200`, { d: dia })).map((c) => ({ ...c, id: Number(c.id) }));
  const dicho = claves(o.resto), cuandoTxt = dia === hoy ? 'hoy' : `el ${decirDia(dia)}`;
  if (o.hora) l = aEsaHora(l, o.hora, o.sinTurno);
  if (dicho.length) l = deEsaPersona(l, o.resto);
  else if (o.proxima && !o.hora) { const ahora = ahoraRd().slice(11, 16); l = l.filter((c) => dia > hoy || c.hora >= ahora).slice(0, 1); }
  if (!l.length) return decir(TIT, `No encontré ${confirma ? 'citas pendientes de confirmar' : 'citas sin llegada marcada'} ${o.hora || dicho.length ? `así para ${cuandoTxt}` : `para ${cuandoTxt}`}.`, abrir);
  if (l.length === 1) return proponer({ que: o.que, id: l[0]!.id });
  const mas = l.length > TOPE ? ` Son ${l.length}; estas son las primeras. Si no está, dime la hora.` : '';
  return cual(`Hay varias citas para ${cuandoTxt}. Elige una.${mas}`, l.slice(0, TOPE).map((c) => ({ txt: `${h12(c.hora)} · ${c.nombre}`, pedido: { que: o.que, id: c.id } })));
}

async function ordenTarea(q: Quien, o: Extract<Orden, { que: 'tarea_crear' | 'tarea_hecha' | 'tarea_mover' }>): Promise<Cuerpo> {
  const hoy = hoyRd(), ya = ahoraRd().slice(11, 16);
  if (o.que === 'tarea_crear') {
    const TIT = 'Crear una tarea', EJ = 'Por ejemplo: «recuérdame llamar al laboratorio mañana a las 9».';
    if (!o.resto) return decir(TIT, `Dime qué anoto y para cuándo. ${EJ}`, { acciones: [VER_TAREAS] });
    if (o.vaga) return decir(TIT, `Dime el día exacto. ${EJ}`);
    if (o.fecha && (o.fecha < hoy || (o.fecha === hoy && o.hora && o.hora < ya))) return decir(TIT, `Ese momento ya pasó (${cuando(o.fecha, o.hora).toLowerCase()}). Dime otro.`);
    // Sin día: hoy, o mañana si esa hora ya pasó
    return proponer({ que: 'tarea_crear', titulo: o.resto, fecha: o.fecha ?? (o.hora && o.hora < ya ? sumarDias(hoy, 1) : hoy), hora: o.hora }, q);
  }
  const mueve = o.que === 'tarea_mover', TIT = mueve ? 'Cambiar una tarea de fecha' : 'Marcar una tarea como hecha';
  if (mueve && (o.vaga || (!o.fecha && !o.hora))) return decir(TIT, 'Dime para qué día la paso. Por ejemplo: «pasa la tarea de los guantes para el lunes».', { acciones: [VER_TAREAS] });
  if (mueve && o.fecha && o.fecha < hoy) return decir(TIT, 'Ese día ya pasó. Dime otro.');
  const l = lasQueSeParecen((await misTareas(q)).filter((t) => (mueve ? t.puede_mover : t.puede_completar)), o.resto);
  if (!l.length) return decir(TIT, claves(o.resto).length ? 'No encontré una tarea pendiente tuya con esas palabras.' : 'Dime cuál, con una o dos palabras de su título.', { acciones: [VER_TAREAS] });
  const pedido = (t: (typeof l)[number]): PedidoEco => (mueve ? { que: 'tarea_mover', id: t.id, fecha: o.fecha ?? (t.fecha < hoy ? hoy : t.fecha), hora: o.hora ?? t.hora } : { que: 'tarea_hecha', id: t.id });
  if (l.length === 1) return proponer(pedido(l[0]!), q);
  return cual(`Hay varias tareas parecidas. Elige una.${l.length > TOPE ? ` Son ${l.length}; estas son las primeras.` : ''}`, l.slice(0, TOPE).map((t) => ({ txt: `${t.titulo} · ${cuando(t.fecha, t.hora)}`, pedido: pedido(t) })));
}

/** Lo que se haría, leído de nuevo de la base: nunca se enseña lo que mandó el navegador. */
export async function proponer(p: PedidoEco, q?: Quien): Promise<Cuerpo> {
  if (p.que === 'tarea_crear') return proponerla({ pedido: p, titulo: 'Crear esta tarea para ti', filas: [{ txt: 'Tarea', valor: p.titulo }, { txt: 'Cuándo', valor: cuando(p.fecha, p.hora) }] });
  if (p.que === 'tareas_crear') return proponerTareas(p);
  if (p.que === 'tarea_hecha' || p.que === 'tarea_mover') {
    const t = fila(q!, await obtener(p.id, q));
    if (t.completada) return decir('Esa tarea ya está hecha', `**${t.titulo}** ya estaba marcada como hecha.`, { acciones: [VER_TAREAS] });
    return proponerla(p.que === 'tarea_hecha'
      ? { pedido: p, titulo: 'Marcar esta tarea como hecha', filas: [{ txt: 'Tarea', valor: t.titulo }, { txt: 'Era para', valor: cuando(t.fecha, t.hora) }] }
      : { pedido: p, titulo: 'Cambiar esta tarea de fecha', filas: [{ txt: 'Tarea', valor: t.titulo }, { txt: 'Estaba para', valor: cuando(t.fecha, t.hora) }, { txt: 'Pasa a', valor: cuando(p.fecha, p.hora) }] });
  }
  if (p.que === 'cita_crear') return proponerCrear(p);
  if (p.que === 'cita_mover' || p.que === 'cita_cancelar') return proponerCita(p);
  if (p.que === 'paciente_crear') return proponerPaciente(p);
  if (p.que === 'recuerdo_guardar') return proponerRecuerdo(p, q!);
  if (p.que === 'recuerdo_olvidar') return proponerOlvido(p.id, q!);
  const c = await citaPorId(p.id), filas = filasCita(c);
  if (p.que === 'cita_confirmar') return c.estado === 'pendiente' ? proponerla({ pedido: p, titulo: 'Confirmar esta cita', filas }) : decir('Esa cita ya no está pendiente', 'Alguien la cambió. Ábrela en la Agenda para ver cómo quedó.', { acciones: [irAgenda(c.dia)] });
  return !c.llego && ['pendiente', 'confirmada'].includes(c.estado) ? proponerla({ pedido: p, titulo: 'Marcar que ya llegó', filas }) : decir('Esa llegada ya está marcada', 'O la cita cambió de estado. Ábrela en la Agenda para ver cómo quedó.', { acciones: [irAgenda(c.dia)] });
}

const TEMA: Record<PedidoEco['que'] | 'recuerdos', string> = { tarea_crear: 'tareas.crear', tareas_crear: 'tareas.crear', tarea_hecha: 'tareas.hecha', tarea_mover: 'tareas.hecha', cita_confirmar: 'agenda.confirmar', cita_llegada: 'agenda.llegada',
  cita_crear: 'agenda.crear', cita_mover: 'agenda.mover', cita_cancelar: 'agenda.cancelar', paciente_crear: 'pacientes.crear',
  recuerdo_guardar: 'general.memoria', recuerdo_olvidar: 'general.memoria', recuerdos: 'general.memoria' };
const SIN_PERMISO: Cuerpo = { ...vacio, resultado: 'sin_permiso', titulo: 'No puedo hacer eso por ti', texto: 'Tu usuario no tiene permiso para esto. Si lo necesitas, pídelo a quien administra los usuarios.' };

/** Lo que Eco propone para una orden ya leída. `contexto` = de qué cita o paciente se venía hablando. */
export async function ordenar(q: Quien, o: Orden, contexto?: ContextoEco) {
  const tema = TEMA[o.que];
  if (!permite(q, o.que)) return { tema, cuerpo: SIN_PERMISO };
  switch (o.que) {
    case 'cita_confirmar': case 'cita_llegada': return { tema, cuerpo: await ordenEstado(o, contexto?.cita) };
    case 'cita_mover': case 'cita_cancelar': return { tema, cuerpo: await ordenCita(o, contexto?.cita) };
    case 'cita_crear': return { tema, cuerpo: await ordenCrear(q, o, contexto?.paciente) };
    case 'paciente_crear': return { tema, cuerpo: await proponerPaciente(o) };
    case 'recuerdo_guardar': case 'recuerdo_olvidar': case 'recuerdos': return { tema, cuerpo: await ordenMemoria(q, o) };
    default: return { tema, cuerpo: await ordenTarea(q, o) };
  }
}
/** Lo que se contestó a lo que Eco preguntó, o la corrección de lo que propuso; null si era otra cosa. */
export async function seguir(q: Quien, c: ContextoEco, texto: string, esOtra: () => Promise<boolean>) {
  if (!c.pedido || !permite(q, c.pedido.que)) return null;
  const r = await completar(q, c.pedido, texto, ahoraRd(), !!c.falta);
  if (!r || (esCuerpo(r) && (await esOtra()))) return null;
  return { tema: TEMA[c.pedido.que], cuerpo: esCuerpo(r) ? r : await proponer(r, q) };
}
export const elegida = async (q: Quien, p: PedidoEco) => ({ tema: TEMA[p.que], cuerpo: permite(q, p.que) ? await proponer(p, q) : SIN_PERMISO });

async function volverAtras(q: Quien, d: DeshacerEco, p: Peticion): Promise<HechoEco> {
  if (d.que === 'cita_quitar' || d.que === 'cita_devolver' || d.que === 'cita_reabrir') return { texto: await deshacerCita(q, d, p), accion: null, deshacer: null };
  if (d.que === 'paciente_quitar') return { texto: await quitarPaciente(q, d.id, p), accion: null, deshacer: null };
  if (d.que === 'recuerdo_quitar') { await olvidar(q, d.id, p); return { texto: 'Lo deshice. No lo recordaré.', accion: null, deshacer: null }; }
  if (d.que === 'recuerdo_devolver') { await devolver(q, d.id, p); return { texto: 'Lo deshice. Lo sigo recordando.', accion: null, deshacer: null }; }
  if (d.que === 'tarea_quitar') await eliminar(q, { id: d.id }, p);
  else if (d.que === 'tareas_quitar') await quitarTareas(q, d.ids, p);
  else if (d.que === 'tarea_reabrir') { await completarTarea(q, { id: d.id, completada: false }, p); if (d.siguiente) await eliminar(q, { id: d.siguiente }, p); }
  else if (d.que === 'tarea_devolver') await mover(q, { id: d.id, fecha: d.fecha, hora: d.hora }, p);
  else if (d.que === 'cita_pendiente') await cambiarEstado(q, { id: d.id, estado: 'pendiente', desde: 'confirmada' }, p);
  else await flujo(q, { id: d.id, paso: 'deshacer', quita: 'llegada', volver: d.pendiente ? 'pendiente' : undefined }, p);
  return { texto: 'Lo deshice. Todo quedó como estaba.', accion: null, deshacer: null };
}

/** «…9:00 a. m.» ya trae su punto. */
export const hacer = async (q: Quien, cuerpo: unknown, p: Peticion): Promise<HechoEco> => { const h = await ejecutar(q, cuerpo, p); return { ...h, texto: h.texto.replace(/([ap]\. m\.)\./g, '$1') }; };
async function ejecutar(q: Quien, cuerpo: unknown, p: Peticion): Promise<HechoEco> {
  const i = hacerEcoSchema.parse(cuerpo), que = 'pedido' in i ? i.pedido.que : i.deshacer.que;
  exigir(permite(q, que), 'Tu usuario no tiene permiso para esto.');
  if ('deshacer' in i) return volverAtras(q, i.deshacer, p);
  const x = i.pedido;
  if (x.que === 'recuerdo_guardar') return guardarRecuerdo(q, x, p);
  if (x.que === 'recuerdo_olvidar') return olvidar(q, x.id, p);
  if (x.que === 'tareas_crear') return hacerTareas(q, x, p);
  if (x.que === 'tarea_crear') {
    const id = await crearTarea(q, { ...x, paciente: null }, p);
    return { texto: `Listo, la anoté en tus tareas. ${cuando(x.fecha, x.hora)}.`, accion: VER_TAREAS, deshacer: { que: 'tarea_quitar', id } };
  }
  if (x.que === 'tarea_hecha') {
    if (fila(q, await obtener(x.id, q)).completada) throw err('Esa tarea ya estaba hecha.', 409, 'estado');
    const r = await completarTarea(q, { id: x.id, completada: true }, p), s = r.siguiente;
    return { texto: `Listo, quedó como hecha.${s ? ` Como se repite, creé la siguiente: ${cuando(s.fecha, s.hora).replace(/^./, (a) => a.toLowerCase())}.` : ''}`, accion: VER_TAREAS, deshacer: { que: 'tarea_reabrir', id: x.id, siguiente: s?.puede_editar ? s.id : null } };
  }
  if (x.que === 'tarea_mover') {
    const antes = fila(q, await obtener(x.id, q));
    await mover(q, { id: x.id, fecha: x.fecha, hora: x.hora }, p);
    return { texto: `Listo, la pasé. ${cuando(x.fecha, x.hora)}.`, accion: VER_TAREAS, deshacer: { que: 'tarea_devolver', id: x.id, fecha: antes.fecha, hora: antes.hora } };
  }
  if (x.que === 'cita_crear') return hacerCrear(q, x, p);
  if (x.que === 'cita_mover' || x.que === 'cita_cancelar') return hacerCita(q, x, p);
  if (x.que === 'paciente_crear') return hacerPaciente(q, x, p);
  const c = await citaPorId(x.id), accion = irAgenda(c.dia), contexto = { cita: x.id };
  if (x.que === 'cita_confirmar') {
    if (c.estado !== 'pendiente') throw err('Esa cita ya no está pendiente. Ábrela en la Agenda para ver cómo quedó.', 409, 'estado');
    await cambiarEstado(q, { id: x.id, estado: 'confirmada', desde: 'pendiente' }, p);
    return { texto: 'Listo, la cita quedó confirmada.', accion, deshacer: { que: 'cita_pendiente', id: x.id }, contexto };
  }
  if (c.llego) throw err('Esa llegada ya estaba marcada.', 409, 'estado');
  const r = await flujo(q, { id: x.id, paso: 'llegada' }, p);
  return { texto: `Listo, está en la sala de espera${r.turno ? `, turno ${r.turno}` : ''}.`, accion, deshacer: { que: 'cita_sin_llegada', id: x.id, pendiente: c.estado === 'pendiente' }, contexto };
}

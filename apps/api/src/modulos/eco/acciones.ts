import { hacerEcoSchema, type DeshacerEco, type ElegirEco, type HechoEco, type PedidoEco, type PropuestaEco, type RespuestaEco } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { ahoraRd, err, exigir, hoyRd, puede, sumarDias, type Quien } from '../agenda/comun';
import { cambiarEstado, flujo } from '../agenda/escribir';
import { SQL_TAREA, fila, obtener, vistaSql } from '../tareas/comun';
import { completar, eliminar, guardar, mover } from '../tareas/escribir';
import { decirDia } from './fechas';
import { claves, type Orden } from './ordenes';
import { normalizar, parecidas } from './texto';

/**
 * eco-6 · Lo que Eco hace por la persona. `proponer` solo lee y enseña lo que haría; `hacer` lo ejecuta cuando la persona
 * toca «Sí, hazlo», con las funciones de Tareas y Agenda (sus permisos, sus reglas y su bitácora). Nunca toca dinero ni lo
 * clínico, y ninguna de estas acciones le escribe a un paciente.
 */
type Cuerpo = Omit<RespuestaEco, 'turno' | 'voz'>;
const vacio = { pasos: [], acciones: [], opciones: [], relacionadas: [] };
const VER_TAREAS = { tipo: 'ir', ruta: '/tareas', txt: 'Abrir Tareas' } as const;
const TOPE = 5;

const PERMISOS = { tarea: ['puede_ver_tareas', 'puede_eco_tareas'], cita: ['puede_ver_citas', 'puede_cambiar_estado', 'puede_eco_agenda'] } as const;
/** Lo que pide la pantalla y, además, que Eco pueda hablarle de ese módulo. Crear una tarea no enseña nada: basta con Tareas. */
const permite = (q: Quien, que: string) => (que === 'tarea_crear' || que === 'tarea_quitar' ? puede(q, 'puede_ver_tareas') : PERMISOS[que.startsWith('tarea') ? 'tarea' : 'cita'].every((p) => puede(q, p)));

const h12 = (hm: string) => { const [h, m] = hm.split(':').map(Number) as [number, number]; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
export function cuando(f: string, hora: string | null): string {
  const hoy = hoyRd(), dia = f === hoy ? 'Hoy' : f === sumarDias(hoy, 1) ? `Mañana, ${decirDia(f)}` : decirDia(f).replace(/^./, (x) => x.toUpperCase());
  return `${dia}${hora ? `, ${h12(hora)}` : ', sin hora'}`;
}
const decir = (titulo: string, texto: string, mas: Partial<Cuerpo> = {}): Cuerpo => ({ ...vacio, resultado: 'respuesta', titulo, texto, ...mas });
const proponerla = (p: PropuestaEco): Cuerpo => decir('¿Lo hago?', 'Revísalo. No hago nada hasta que toques **Sí, hazlo**.', { propuesta: p });
const cual = (texto: string, elegir: ElegirEco[]): Cuerpo => decir('¿Cuál de estas?', texto, { elegir });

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

// ── Citas ──
interface Cita { id: number; nombre: string; dia: string; hora: string; estudio: string | null; estado: string; llego: boolean; medico: string }
const SQL_CITAS = `SELECT c.id, coalesce(nullif(trim(c.nombre), ''), trim(concat_ws(' ', c.paciente_nombre, c.paciente_apellido))) AS nombre, to_char(c.fecha, 'YYYY-MM-DD') AS dia,
    to_char(c.fecha, 'HH24:MI') AS hora, c.estudio, c.estado, (c.hora_llegada IS NOT NULL) AS llego, trim(concat_ws(' ', m.nombre, m.apellido)) AS medico
  FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id WHERE c.deleted_at IS NULL`;
const citaPorId = async (id: number) => {
  const c = await uno<Cita>(`${SQL_CITAS} AND c.id = :id`, { id });
  if (!c) throw err('Esa cita ya no está en la Agenda.', 404, 'no_encontrado');
  return { ...c, id: Number(c.id) };
};
const lineaCita = (c: Cita) => `${h12(c.hora)} · ${c.nombre}`;
/** «Las 10» puede ser de la mañana o de la noche; sin minutos, vale cualquiera de esa hora si no hay una en punto. */
export function aEsaHora<T extends { hora: string }>(lista: readonly T[], hora: string, sinTurno: boolean): T[] {
  const [h, m] = hora.split(':').map(Number) as [number, number], es = (x: number) => x === h || (sinTurno && x % 12 === h % 12);
  const misma = lista.filter((c) => es(Number(c.hora.slice(0, 2)))), justas = misma.filter((c) => Number(c.hora.slice(3)) === m);
  return justas.length || m ? justas : misma;
}

async function ordenCita(o: Extract<Orden, { proxima: boolean }>): Promise<Cuerpo> {
  const confirma = o.que === 'cita_confirmar', hoy = hoyRd(), dia = o.fecha ?? hoy, TIT = confirma ? 'Confirmar una cita' : 'Marcar la llegada';
  const abrir = { acciones: [{ tipo: 'ir' as const, ruta: `/agenda?dia=${dia}`, txt: 'Abrir la Agenda' }] };
  if (o.vaga) return decir(TIT, 'Dime el día exacto. Por ejemplo: «confirma la cita de mañana a las 10».');
  if (!confirma && dia !== hoy) return decir(TIT, 'La llegada solo se marca en las citas de hoy.', abrir);
  if (dia < hoy) return decir(TIT, 'Ese día ya pasó.', abrir);
  let l = (await sel<Cita>(`${SQL_CITAS} AND c.fecha >= :d::date AND c.fecha < :d::date + 1 AND ${confirma ? "c.estado = 'pendiente'" : "c.estado IN ('pendiente', 'confirmada') AND c.hora_llegada IS NULL"} ORDER BY c.fecha, c.id LIMIT 200`, { d: dia })).map((c) => ({ ...c, id: Number(c.id) }));
  const dicho = claves(o.resto), cuandoTxt = dia === hoy ? 'hoy' : `el ${decirDia(dia)}`;
  if (o.hora) l = aEsaHora(l, o.hora, o.sinTurno);
  if (dicho.length) l = l.filter((c) => { const w = normalizar(c.nombre).split(' '); return dicho.every((x) => w.some((y) => y === x || (x.length > 3 && parecidas(x, y)))); });
  else if (o.proxima && !o.hora) { const ahora = ahoraRd().slice(11, 16); l = l.filter((c) => dia > hoy || c.hora >= ahora).slice(0, 1); }
  if (!l.length) return decir(TIT, `No encontré ${confirma ? 'citas pendientes de confirmar' : 'citas sin llegada marcada'} ${o.hora || dicho.length ? `así para ${cuandoTxt}` : `para ${cuandoTxt}`}.`, abrir);
  if (l.length === 1) return proponer({ que: o.que, id: l[0]!.id });
  const mas = l.length > TOPE ? ` Son ${l.length}; estas son las primeras. Si no está, dime la hora.` : '';
  return cual(`Hay varias citas para ${cuandoTxt}. Elige una.${mas}`, l.slice(0, TOPE).map((c) => ({ txt: lineaCita(c), pedido: { que: o.que, id: c.id } })));
}

async function ordenTarea(q: Quien, o: Exclude<Orden, { proxima: boolean }>): Promise<Cuerpo> {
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
  if (p.que === 'tarea_hecha' || p.que === 'tarea_mover') {
    const t = fila(q!, await obtener(p.id, q));
    if (t.completada) return decir('Esa tarea ya está hecha', `**${t.titulo}** ya estaba marcada como hecha.`, { acciones: [VER_TAREAS] });
    return proponerla(p.que === 'tarea_hecha'
      ? { pedido: p, titulo: 'Marcar esta tarea como hecha', filas: [{ txt: 'Tarea', valor: t.titulo }, { txt: 'Era para', valor: cuando(t.fecha, t.hora) }] }
      : { pedido: p, titulo: 'Cambiar esta tarea de fecha', filas: [{ txt: 'Tarea', valor: t.titulo }, { txt: 'Estaba para', valor: cuando(t.fecha, t.hora) }, { txt: 'Pasa a', valor: cuando(p.fecha, p.hora) }] });
  }
  const c = await citaPorId(p.id), filas = [{ txt: 'Paciente', valor: c.nombre }, { txt: 'Cita', valor: cuando(c.dia, c.hora) }, ...(c.estudio ? [{ txt: 'Para', valor: c.estudio }] : []), ...(c.medico ? [{ txt: 'Con', valor: c.medico }] : [])];
  if (p.que === 'cita_confirmar') return c.estado === 'pendiente' ? proponerla({ pedido: p, titulo: 'Confirmar esta cita', filas }) : decir('Esa cita ya no está pendiente', 'Alguien la cambió. Ábrela en la Agenda para ver cómo quedó.', { acciones: [{ tipo: 'ir', ruta: `/agenda?dia=${c.dia}`, txt: 'Abrir la Agenda' }] });
  return !c.llego && ['pendiente', 'confirmada'].includes(c.estado) ? proponerla({ pedido: p, titulo: 'Marcar que ya llegó', filas }) : decir('Esa llegada ya está marcada', 'O la cita cambió de estado. Ábrela en la Agenda para ver cómo quedó.', { acciones: [{ tipo: 'ir', ruta: `/agenda?dia=${c.dia}`, txt: 'Abrir la Agenda' }] });
}

const TEMA: Record<PedidoEco['que'], string> = { tarea_crear: 'tareas.crear', tarea_hecha: 'tareas.hecha', tarea_mover: 'tareas.hecha', cita_confirmar: 'agenda.confirmar', cita_llegada: 'agenda.llegada' };
const SIN_PERMISO: Cuerpo = { ...vacio, resultado: 'sin_permiso', titulo: 'No puedo hacer eso por ti', texto: 'Tu usuario no tiene permiso para esto. Si lo necesitas, pídelo a quien administra los usuarios.' };

/** Lo que Eco propone para una orden ya leída. */
export const ordenar = async (q: Quien, o: Orden) => ({ tema: TEMA[o.que], cuerpo: !permite(q, o.que) ? SIN_PERMISO : 'proxima' in o ? await ordenCita(o) : await ordenTarea(q, o) });
export const elegida = async (q: Quien, p: PedidoEco) => ({ tema: TEMA[p.que], cuerpo: permite(q, p.que) ? await proponer(p, q) : SIN_PERMISO });

async function volverAtras(q: Quien, d: DeshacerEco, p: Peticion): Promise<HechoEco> {
  if (d.que === 'tarea_quitar') await eliminar(q, { id: d.id }, p);
  else if (d.que === 'tarea_reabrir') { await completar(q, { id: d.id, completada: false }, p); if (d.siguiente) await eliminar(q, { id: d.siguiente }, p); }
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
  if (x.que === 'tarea_crear') {
    // Un segundo toque o un reintento de la red no crea otra igual
    const ya = await uno<{ id: number }>(`SELECT id FROM agenda.tareas WHERE creado_por = :u AND titulo = :t AND fecha = :f AND hora IS NOT DISTINCT FROM (:h)::time AND deleted_at IS NULL AND creado_en > now() - interval '1 minute' LIMIT 1`, { u: q.uid, t: x.titulo, f: x.fecha, h: x.hora });
    const id = ya ? Number(ya.id) : (await guardar(q, { titulo: x.titulo, fecha: x.fecha, hora: x.hora }, p)).tarea.id;
    return { texto: `Listo, la anoté en tus tareas. ${cuando(x.fecha, x.hora)}.`, accion: VER_TAREAS, deshacer: { que: 'tarea_quitar', id } };
  }
  if (x.que === 'tarea_hecha') {
    if (fila(q, await obtener(x.id, q)).completada) throw err('Esa tarea ya estaba hecha.', 409, 'estado');
    const r = await completar(q, { id: x.id, completada: true }, p), s = r.siguiente;
    return { texto: `Listo, quedó como hecha.${s ? ` Como se repite, creé la siguiente: ${cuando(s.fecha, s.hora).replace(/^./, (a) => a.toLowerCase())}.` : ''}`, accion: VER_TAREAS, deshacer: { que: 'tarea_reabrir', id: x.id, siguiente: s?.puede_editar ? s.id : null } };
  }
  if (x.que === 'tarea_mover') {
    const antes = fila(q, await obtener(x.id, q));
    await mover(q, { id: x.id, fecha: x.fecha, hora: x.hora }, p);
    return { texto: `Listo, la pasé. ${cuando(x.fecha, x.hora)}.`, accion: VER_TAREAS, deshacer: { que: 'tarea_devolver', id: x.id, fecha: antes.fecha, hora: antes.hora } };
  }
  const c = await citaPorId(x.id), accion = { tipo: 'ir', ruta: `/agenda?dia=${c.dia}`, txt: 'Abrir la Agenda' } as const;
  if (x.que === 'cita_confirmar') {
    if (c.estado !== 'pendiente') throw err('Esa cita ya no está pendiente. Ábrela en la Agenda para ver cómo quedó.', 409, 'estado');
    await cambiarEstado(q, { id: x.id, estado: 'confirmada', desde: 'pendiente' }, p);
    return { texto: 'Listo, la cita quedó confirmada.', accion, deshacer: { que: 'cita_pendiente', id: x.id } };
  }
  if (c.llego) throw err('Esa llegada ya estaba marcada.', 409, 'estado');
  const r = await flujo(q, { id: x.id, paso: 'llegada' }, p);
  return { texto: `Listo, está en la sala de espera${r.turno ? `, turno ${r.turno}` : ''}.`, accion, deshacer: { que: 'cita_sin_llegada', id: x.id, pendiente: c.estado === 'pendiente' } };
}

import type { AccionEco, PedidoEco, RespuestaEco } from '@ecovita/shared';
import { z } from 'zod';
import { sel } from '@/lib/pg';
import { ahoraRd, hoyRd, puede, sumarDias, type Quien } from '../agenda/comun';
import { SQL_CITAS, h12, irAgenda, type Cita, type Cuerpo } from './acciones-comun';
import { decirDia, type Periodo } from './fechas';
import { temaPorId } from './guia';
import { contestar, hablado, preguntar, vacia } from './responder';
import { vestir } from './voz-firma';

/**
 * eco-18 (Carlos, 28-dic-2026: «lo más parecido a una inteligencia artificial») · La IA piensa y Ecognia hace: ella solo escribe los
 * pasos y Eco los corre aquí, con los permisos de la persona. Lo que sale de la base nunca vuelve a la IA, y lo que cambia algo se
 * propone y espera el «Sí, hazlo».
 */
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((f) => { const d = new Date(`${f}T00:00:00Z`); return !Number.isNaN(+d) && d.toISOString().startsWith(f); });
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const ESTADOS = ['pendiente', 'confirmada', 'completada', 'cancelada', 'no_show'] as const;
const paso = z.discriminatedUnion('haz', [
  z.object({ haz: z.literal('tema'), id: z.string().max(80), desde: fecha.nullish(), hasta: fecha.nullish() }),
  z.object({ haz: z.literal('citas'), desde: fecha, hasta: fecha.nullish(), estados: z.array(z.enum(ESTADOS)).max(5).nullish() }),
  z.object({ haz: z.literal('tareas'), titulo: z.string().trim().min(1).max(160), fecha, hora: hora.nullish() }),
  z.object({ haz: z.literal('pide'), texto: z.string().trim().min(1).max(300) }),
]);
export type PasoPlan = z.infer<typeof paso>;
const PASOS = 6, TAREAS = 20, A_LA_VISTA = 10;

/** El plan que escribió la IA, con los nombres de verdad ya puestos; null si no se entiende. */
export function leerPlan(crudo: string, devolver: (t: string) => string): PasoPlan[] | null {
  try {
    const p = z.array(paso).min(1).max(PASOS).parse(JSON.parse(crudo.replace(/^```\w*\n?|\n?```$/g, '')));
    return p.map((x) => (x.haz === 'pide' ? { ...x, texto: devolver(x.texto).slice(0, 300) } : x.haz === 'tareas' ? { ...x, titulo: devolver(x.titulo).slice(0, 160) } : x));
  } catch { return null; }
}

/** Lo que la IA explica en sus reglas. Con ejemplos: los modelos chicos los siguen mejor que una descripción. */
export const REGLAS_PLAN = `- Datos del centro o algo por hacer: no tienes los datos ni los verás, pero sabes pedírselos a Ecognia. Si piden cifras, citas, ventas, pacientes o reportes del centro, o que se haga algo, responde solo <ecognia>[pasos en JSON]</ecognia>, sin nada más. Hasta ${PASOS} pasos, en orden. Cada paso es uno de estos:
  {"haz":"tema","id":"id de la lista","desde":"AAAA-MM-DD","hasta":"AAAA-MM-DD"}: la cifra de un tema que dice (cifra). Sin fechas si no las dijo.
  {"haz":"citas","desde":"AAAA-MM-DD","hasta":"AAAA-MM-DD","estados":["no_show"]}: la lista de citas. Estados: pendiente, confirmada, completada, cancelada, no_show (faltó). Sin estados, todas.
  {"haz":"tareas","titulo":"Llamar a {paciente}","fecha":"AAAA-MM-DD","hora":"HH:MM"}: una tarea por cada paciente de la lista de citas de antes, si el título lleva {paciente}; si no, una sola. La hora es opcional.
  {"haz":"pide","texto":"mueve la cita de [nombre 1] para el jueves a las 3"}: una orden o pregunta suelta en español sencillo. Órdenes que Ecognia sabe: crear, mover, cancelar y confirmar una cita, marcar que un paciente llegó, registrar un paciente, y crear, mover o terminar una tarea.
  Ejemplo. «Mira quién faltó ayer y ponme a llamarlos mañana temprano», si hoy es 2026-03-10: <ecognia>[{"haz":"citas","desde":"2026-03-09","estados":["no_show"]},{"haz":"tareas","titulo":"Llamar a {paciente} porque faltó a su cita","fecha":"2026-03-11","hora":"08:00"}]</ecognia>
  Lo que cambia algo va de último y solo uno: Ecognia le pide el sí a la persona. Cobrar, facturar y lo clínico no se puede pedir: explica en una frase que se hace en su módulo.`;

const DICHO: Record<(typeof ESTADOS)[number], [string, string]> = { pendiente: ['pendiente', 'pendientes'], confirmada: ['confirmada', 'confirmadas'], completada: ['completada', 'completadas'], cancelada: ['cancelada', 'canceladas'], no_show: ['en la que no se presentó', 'en las que no se presentaron'] };
const decirPeriodo = (desde: string, hasta: string): string => {
  const hoy = hoyRd();
  if (desde !== hasta) return `del ${decirDia(desde)} al ${decirDia(hasta)}`;
  return desde === hoy ? 'hoy' : desde === sumarDias(hoy, -1) ? 'ayer' : desde === sumarDias(hoy, 1) ? 'mañana' : `el ${decirDia(desde)}`;
};
const periodoDe = (desde?: string | null, hasta?: string | null): Periodo | null => {
  if (!desde) return null;
  const h = hasta && hasta >= desde ? hasta : desde;
  return { desde, hasta: h, dicho: decirPeriodo(desde, h) };
};
type CitaPlan = Cita & { paciente: number | null; total?: number };

async function citas(x: Extract<PasoPlan, { haz: 'citas' }>): Promise<{ l: CitaPlan[]; n: number; texto: string; hice: string; accion: AccionEco }> {
  const p = periodoDe(x.desde, x.hasta)!, estados = x.estados?.length ? [...new Set(x.estados)] : null;
  const l = (await sel<CitaPlan>(`${SQL_CITAS.replace('SELECT c.id,', 'SELECT c.id, c.paciente_id AS paciente, count(*) OVER () AS total,')} AND c.fecha >= :d::date AND c.fecha < :h::date + 1 ${estados ? 'AND c.estado = ANY(:e::text[])' : ''} ORDER BY c.fecha, c.id LIMIT 300`, { d: p.desde, h: p.hasta, e: estados }))
    .map((c) => ({ ...c, id: Number(c.id), paciente: Number(c.paciente) || null }));
  // El total de verdad, aunque no se lean todas
  const total = Number(l[0]?.total) || l.length;
  const como = (n: number) => (estados ? ` ${estados.map((e) => DICHO[e][n === 1 ? 0 : 1]).join(' o ')}` : ''), dia = p.desde === p.hasta ? '' : null;
  const filas = l.slice(0, A_LA_VISTA).map((c) => `· ${dia === null ? `${decirDia(c.dia)}, ` : ''}${h12(c.hora)} · ${c.nombre}${c.estudio ? `, ${c.estudio}` : ''}`);
  const texto = l.length ? `**${total}** ${total === 1 ? 'cita' : 'citas'}${como(total)}, ${p.dicho}:\n${filas.join('\n')}${total > A_LA_VISTA ? `\nY ${total - A_LA_VISTA} más en la Agenda.` : ''}` : `No hay citas${como(2)}, ${p.dicho}.`;
  return { l, n: total, texto, hice: `Busqué las citas de ${p.dicho.replace(/^el |^del /, '')}: ${total}`, accion: irAgenda(p.desde) };
}

/** Una tarea por paciente (el mismo no se repite), o una sola si el título no lo nombra. */
export function tareasDe(x: Extract<PasoPlan, { haz: 'tareas' }>, l: readonly (Pick<CitaPlan, 'nombre' | 'paciente'> & { hora?: string })[] | null): Extract<PedidoEco, { que: 'tareas_crear' }>['tareas'] {
  const base = { fecha: x.fecha, hora: x.hora ?? null };
  if (!/\{paciente\}/i.test(x.titulo)) return [{ titulo: x.titulo, paciente: null, ...base }];
  const uno = new Map((l ?? []).map((c) => [c.paciente ?? c.nombre, c]));
  const todos = [...uno.values()], repetido = (n: string) => todos.filter((c) => c.nombre === n).length > 1;
  // Dos pacientes con el mismo nombre: la hora de la cita dice cuál es cuál
  const quien = (c: (typeof todos)[number]) => (c.hora && repetido(c.nombre) ? `${c.nombre} (cita de las ${h12(c.hora)})` : c.nombre);
  return todos.map((c) => ({ titulo: x.titulo.replace(/\{paciente\}/gi, () => quien(c)).slice(0, 200), paciente: c.paciente, ...base }));
}

const SIN_CITAS = 'Tu usuario no tiene permiso para que yo le hable de las citas. Si lo necesitas, pídelo a quien administra los usuarios.';
const limpiaVoz = (t: string) => t.replace(/([.?!])\s+(?=[.?!])/g, '$1').trim();

/** Corre los pasos en orden. Se detiene en el primero que necesita a la persona: un sí, elegir una o un dato que falta. */
export async function correrPlan(q: Quien, plan: readonly PasoPlan[], pagina: string): Promise<RespuestaEco> {
  const textos: string[] = [], voces: string[] = [], hice: string[] = [], acciones: AccionEco[] = [];
  let lista: CitaPlan[] | null = null, dicha = '', espera: Cuerpo | null = null, dinero = false, titulo = '', sinPermiso = 0, i = 0;
  for (; i < plan.length && !espera; i++) {
    const x = plan[i]!;
    if (x.haz === 'citas') {
      if (!puede(q, 'puede_ver_citas') || !puede(q, 'puede_eco_agenda')) { textos.push(SIN_CITAS); voces.push(SIN_CITAS); sinPermiso++; lista = []; continue; }
      const r = await citas(x);
      lista = r.l; dicha = r.texto; titulo ||= 'Lo que encontré'; textos.push(r.texto); hice.push(r.hice); acciones.push(r.accion);
      voces.push(r.n ? `Encontré ${r.n === 1 ? 'una cita' : `${r.n} citas`}.` : r.texto);
    } else if (x.haz === 'tareas') {
      if (`${x.fecha} ${x.hora ?? '23:59'}` < ahoraRd().slice(0, 16)) { const ya = 'Ese momento para la tarea ya pasó. Dime otro.'; textos.push(ya); voces.push(ya); continue; }
      const t = tareasDe(x, lista);
      // Sin a quién llamar no hay tareas que crear: ya se dijo que no hay citas
      if (!t.length) { if (!lista) { textos.push('No sé para quién son esas tareas. Dime de qué citas o de qué pacientes.'); voces.push('Me falta saber para quién son las tareas.'); } continue; }
      const { elegida } = await import('./acciones');
      if (t.length > TAREAS) textos.push(`Son más de ${TAREAS}. Preparo las primeras ${TAREAS}; las demás me las pides después.`);
      espera = (await elegida(q, { que: 'tareas_crear', tareas: t.slice(0, TAREAS) })).cuerpo;
      // Las tareas ya dicen quiénes son: repetir la lista empuja el «Sí, hazlo» fuera de la pantalla
      if (espera.propuesta && t.length > 1 && dicha) textos.splice(textos.indexOf(dicha), 1);
      if (espera.propuesta) hice.push(`Preparé ${t.length === 1 ? 'una tarea' : `${Math.min(t.length, TAREAS)} tareas`}`);
    } else if (x.haz === 'tema') {
      const t = temaPorId.get(x.id);
      if (!t) continue;
      const c = await contestar(q, t, { periodo: periodoDe(x.desde, x.hasta), dudosa: false, mias: false });
      // Un solo tema contesta como si se lo hubieran preguntado a Eco, con su voz firmada
      if (plan.length === 1) return vestir({ ...c, voz: hablado(c, t.id), turno: null, ia: 'ecognia' }, t.id);
      if (c.resultado === 'sin_permiso') sinPermiso++; else hice.push(`Consulté «${c.titulo}»`);
      titulo ||= 'Lo que encontré'; dinero ||= !!c.dinero; textos.push(`**${c.titulo}**\n${c.texto}`); voces.push(hablado(c, t.id)); acciones.push(...c.acciones);
    } else {
      const { turno: _, voz, ...c } = await preguntar(q, { texto: x.texto, pagina });
      if (plan.length === 1) return { ...c, voz, turno: null, ia: 'ecognia' };
      if (c.propuesta || c.pendiente || c.elegir?.length) { espera = c; hice.push('Preparé el cambio que pediste'); continue; }
      titulo ||= c.titulo; dinero ||= !!c.dinero; textos.push(`**${c.titulo}**\n${c.texto}`); voces.push(voz); acciones.push(...c.acciones);
    }
  }
  if (i < plan.length) textos.push('Lo demás te lo hago después de esto: pídemelo otra vez.');
  if (espera) voces.push(hablado(espera, null));
  if (!textos.length && !espera) return { ...vacia, resultado: 'no_entendida', titulo: 'Eso no lo pude hacer', texto: 'Prueba a decirlo de otra forma.', voz: 'Eso no lo pude hacer. Prueba a decirlo de otra forma.', turno: null, ia: 'ecognia' };
  const unicas = [...new Map(acciones.map((a) => [a.txt, a])).values()].slice(0, 3);
  return { ...vacia, resultado: sinPermiso && !hice.length ? 'sin_permiso' : 'respuesta', titulo: espera?.titulo ?? (titulo || 'Listo'), texto: [...textos, ...(espera ? [espera.texto] : [])].join('\n\n'), voz: limpiaVoz(voces.join(' ')),
    // Con algo por aprobar, un botón a otra pantalla estorba
    acciones: espera ? espera.acciones : unicas, turno: null, ia: 'ecognia', ...(dinero ? { dinero } : {}), ...(hice.length > 1 ? { hice } : {}),
    ...(espera?.propuesta ? { propuesta: espera.propuesta } : {}), ...(espera?.elegir ? { elegir: espera.elegir } : {}), ...(espera?.pendiente ? { pendiente: espera.pendiente } : {}) };
}

const VERBO = '(?:crea|haz|pon|anota|apunta|agenda|busca|dime|di|muestra|ensena|confirma|mueve|pasa|cancela|marca|prepara|recuerda|avisa|saca|dame|manda)(?:me|le|les|la|las|lo|los|melo|mela|melas|melos)?';
const VARIAS = new RegExp(`\\S+ \\S+.*\\b(?:y|luego|despues|entonces)(?: (?:luego|despues|tambien|entonces|me|si))* ${VERBO}\\b`);
/** «Busca quién faltó ayer y créame una tarea»: dos cosas en una frase. Lo que se dicta para una tarea no cuenta: «recuérdame ir y buscar…». */
export const pideVarias = (norm: string) => VARIAS.test(norm) && !/^(?:recuerdame|anota|apunta)/.test(norm);

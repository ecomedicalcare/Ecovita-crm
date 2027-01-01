import { type ElegirEco, type PedidoEco, type PropuestaEco, type RespuestaEco } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { err, hoyRd, puede, sumarDias, type Quien } from '../agenda/comun';
import { decirDia } from './fechas';
import { claves } from './ordenes';
import { normalizar, parecidas } from './texto';

/** eco-6 / eco-13 · Lo que comparten las acciones de Eco: permisos, cómo se propone, cómo se pregunta lo que falta y las citas. */
export type Cuerpo = Omit<RespuestaEco, 'turno' | 'voz'>;
export const vacio = { pasos: [], acciones: [], opciones: [], relacionadas: [] };
export const TOPE = 5;

const AGENDA = ['puede_ver_citas', 'puede_eco_agenda'], TAREAS = ['puede_ver_tareas', 'puede_eco_tareas'], ESTADO = [...AGENDA, 'puede_cambiar_estado'];
/** Lo que pide la pantalla y, además, que Eco pueda hablarle de ese módulo. Crear una tarea no enseña nada: basta con Tareas. */
const PERMISOS: Record<string, readonly string[]> = {
  tarea_crear: ['puede_ver_tareas'], tareas_crear: ['puede_ver_tareas'], tarea_quitar: ['puede_ver_tareas'], tareas_quitar: ['puede_ver_tareas'], tarea_hecha: TAREAS, tarea_mover: TAREAS, tarea_reabrir: TAREAS, tarea_devolver: TAREAS,
  cita_confirmar: ESTADO, cita_llegada: ESTADO, cita_pendiente: ESTADO, cita_sin_llegada: ESTADO, cita_cancelar: ESTADO, cita_reabrir: ESTADO,
  cita_crear: [...AGENDA, 'puede_crear_citas', 'puede_ver_pacientes'], cita_quitar: [...AGENDA, 'puede_eliminar_citas'],
  recuerdo_guardar: ['puede_eco_ia'], recuerdo_devolver: ['puede_eco_ia'], recuerdo_olvidar: [], recuerdo_quitar: [], recuerdos: [],
  paciente_crear: ['puede_ver_pacientes', 'puede_crear_pacientes'], paciente_quitar: ['puede_ver_pacientes', 'puede_eliminar_pacientes'],
};
export function permite(q: Quien, que: string): boolean {
  const todos = (l: readonly string[]) => l.every((p) => puede(q, p as Parameters<typeof puede>[1]));
  if (que === 'cita_mover' || que === 'cita_devolver') return todos(AGENDA) && (puede(q, 'puede_editar_citas') || puede(q, 'puede_modificar_hora'));
  return !!PERMISOS[que] && todos(PERMISOS[que]);
}

export const h12 = (hm: string) => { const [h, m] = hm.split(':').map(Number) as [number, number]; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
export function cuando(f: string, hora: string | null): string {
  const hoy = hoyRd(), dia = f === hoy ? 'Hoy' : f === sumarDias(hoy, 1) ? `Mañana, ${decirDia(f)}` : decirDia(f).replace(/^./, (x) => x.toUpperCase());
  return `${dia}${hora ? `, ${h12(hora)}` : ', sin hora'}`;
}
export const decir = (titulo: string, texto: string, mas: Partial<Cuerpo> = {}): Cuerpo => ({ ...vacio, resultado: 'respuesta', titulo, texto, ...mas });
export const proponerla = (p: PropuestaEco): Cuerpo => decir('¿Lo hago?', 'Revísalo. No hago nada hasta que toques **Sí, hazlo**.', { propuesta: p });
export const cual = (texto: string, elegir: ElegirEco[]): Cuerpo => decir('¿Cuál de estas?', texto, { elegir });
/** Falta un dato: se pregunta uno a la vez, con botones si se puede, y lo próximo que diga la persona lo completa. */
export const falta = (titulo: string, texto: string, pendiente: PedidoEco, elegir?: ElegirEco[]): Cuerpo => decir(titulo, texto, { pendiente, ...(elegir?.length ? { elegir } : {}) });
export const irAgenda = (dia: string) => ({ tipo: 'ir', ruta: `/agenda?dia=${dia}`, txt: 'Abrir la Agenda' }) as const;

export interface Cita { id: number; nombre: string; dia: string; hora: string; estudio: string | null; estado: string; llego: boolean; medico: string }
export const SQL_CITAS = `SELECT c.id, coalesce(nullif(trim(c.nombre), ''), trim(concat_ws(' ', c.paciente_nombre, c.paciente_apellido))) AS nombre, to_char(c.fecha, 'YYYY-MM-DD') AS dia,
    to_char(c.fecha, 'HH24:MI') AS hora, c.estudio, c.estado, (c.hora_llegada IS NOT NULL) AS llego, trim(concat_ws(' ', m.nombre, m.apellido)) AS medico
  FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id WHERE c.deleted_at IS NULL`;
export const citaPorId = async (id: number) => {
  const c = await uno<Cita>(`${SQL_CITAS} AND c.id = :id`, { id });
  if (!c) throw err('Esa cita ya no está en la Agenda.', 404, 'no_encontrado');
  return { ...c, id: Number(c.id) };
};
export const filasCita = (c: Cita) => [{ txt: 'Paciente', valor: c.nombre }, { txt: 'Cita', valor: cuando(c.dia, c.hora) }, ...(c.estudio ? [{ txt: 'Para', valor: c.estudio }] : []), ...(c.medico ? [{ txt: 'Con', valor: c.medico }] : [])];
/** «Las 10» puede ser de la mañana o de la noche; sin minutos, vale cualquiera de esa hora si no hay una en punto. */
export function aEsaHora<T extends { hora: string }>(lista: readonly T[], hora: string, sinTurno: boolean): T[] {
  const [h, m] = hora.split(':').map(Number) as [number, number], es = (x: number) => x === h || (sinTurno && x % 12 === h % 12);
  const misma = lista.filter((c) => es(Number(c.hora.slice(0, 2)))), justas = misma.filter((c) => Number(c.hora.slice(3)) === m);
  return justas.length || m ? justas : misma;
}
/** Las de esa persona: todas las palabras dichas están en el nombre; perdona una letra («Yocasta» por «Yokasta»). */
export function deEsaPersona<T extends { nombre: string }>(lista: readonly T[], dicho: string): T[] {
  const k = claves(dicho);
  return k.length ? lista.filter((c) => { const w = normalizar(c.nombre).split(' '); return k.every((x) => w.some((y) => y === x || (x.length > 3 && parecidas(x, y)))); }) : [...lista];
}

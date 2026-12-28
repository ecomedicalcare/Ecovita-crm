import { ajustarEcoSchema, saludoToca, vistoEcoSchema, type NovedadEco, type NovedadesEco, type TarjetaEco } from '@ecovita/shared';
import { ej, num, uno } from '@/lib/pg';
import { ajustesAspecto } from './aspecto-ajustes';
import { publicosDe } from './recorridos';
import { ajustesRecorridos } from './recorridos-ajustes';
import { nombreEco } from './voz-ajustes';
import { ahoraRd, hoyRd, type Quien } from '../agenda/comun';
import { enCache } from '../tablero/cache';
import { resumenEco, veSemana } from './resumen';
import { lunesDe, resumenSemana } from './semana';

/**
 * eco-5 (Carlos, 26-dic-2026) · Eco habla primero, sin que le pregunten y sin mandar nada fuera de Ecognia. Dice lo mismo que
 * la esfera y con sus mismos permisos; lo que ya dijo no lo repite. Pocos avisos a propósito: uno al empezar el día, uno por
 * la tarde si queda algo, el de la semana y lo que de verdad es nuevo. Las horas, los días y a quién se saluda los pone la
 * clínica (eco-12); lo nuevo y la semana avisan siempre.
 */
const horaRd = () => Number(ahoraRd().slice(11, 13));
/** Lo que avisa al subir. Quedan fuera lo que ya tiene su aviso (tareas) y lo que sube con cada paso del trabajo normal (cobros, consultas abiertas, borradores propios). */
const AVISA_AL_SUBIR = new Set(['ecf', 'pacs', 'inventario']);
/** Una deuda vieja no es un pendiente de esta tarde. */
const FUERA_DEL_CIERRE = new Set(['por_cobrar']);

interface Estado { encendidos: boolean; bienvenida: boolean; dia: string | null; cierre: string | null; semana: string | null; vistos: Record<string, number> }
const NUEVO: Estado = { encendidos: true, bienvenida: false, dia: null, cierre: null, semana: null, vistos: {} };
const estadoDe = async (uid: number): Promise<Estado> =>
  (await uno<Estado>(`SELECT encendidos, bienvenida IS NOT NULL AS bienvenida, dia::text AS dia, cierre::text AS cierre, semana::text AS semana, vistos FROM sistema.eco_avisos WHERE usuario_id = :uid`, { uid })) ?? NUEVO;

/** eco-10 · Quien los apagó tampoco ve el globito. */
export const avisosEncendidos = async (uid: number) => (await estadoDe(uid)).encendidos;

const numero = (v: number) => v.toLocaleString('en-US');
const fila = (t: TarjetaEco) => ({ txt: t.titulo, valor: `${numero(t.valor)} ${t.texto}` });
const base: Pick<NovedadEco, 'clave' | 'valor' | 'filas' | 'tapada' | 'accion'> = { clave: null, valor: 0, filas: [], tapada: false, accion: null };

/** Las cuentas ya dichas, al día: si algo bajó (lo atendieron), la próxima vez que suba vuelve a ser nuevo. */
function alDia(vistos: Record<string, number>, tarjetas: TarjetaEco[], completo: boolean): Record<string, number> {
  const r: Record<string, number> = {};
  for (const k of AVISA_AL_SUBIR) {
    const t = tarjetas.find((x) => x.clave === k), antes = vistos[k];
    // Sin tarjeta y sin fallas no hay nada pendiente; con una falla no se sabe, y se deja como estaba
    const ahora = t ? t.valor : completo ? 0 : antes;
    if (ahora !== undefined) r[k] = antes === undefined ? ahora : Math.min(antes, ahora);
  }
  return r;
}

/** Se pide cada vez que la persona vuelve a la pestaña: un minuto de memoria evita contar lo mismo otra vez. Con otros permisos, otra cuenta. */
export const resumenReciente = (q: Quien) => enCache(`eco:novedades:${q.uid}:${q.claims.rol}:${q.claims.permisos.join()}`, 60_000, () => resumenEco(q), (r) => !r.fallas.length);

export async function novedades(q: Quien): Promise<NovedadesEco> {
  const e = await estadoDe(q.uid);
  if (!e.encendidos) return { encendidos: false, novedades: [] };
  const hoy = hoyRd(), lunes = lunesDe(hoy), r = await resumenReciente(q), lista: NovedadEco[] = [];
  const { saludo } = await ajustesAspecto(), toca = saludoToca(saludo, hoy, horaRd(), saludo.publico.length ? await publicosDe(q.uid, q.claims.rol) : new Set()), saludado = e.dia === hoy, saluda = !saludado && toca.dia;
  const pendientes = r.tarjetas.filter((t) => t.aviso && !t.dinero);
  // eco-11 · Se presenta una sola vez, antes que nada, y no a quien ya hizo ese recorrido
  if (e.bienvenida === false && !(await num("SELECT count(*) FROM sistema.eco_recorridos WHERE usuario_id = :uid AND clave = 'general' AND terminado_en IS NOT NULL", { uid: q.uid }))) {
    const a = await ajustesRecorridos();
    if (a.bienvenida && !a.apagados.includes('general'))
      lista.push({ ...base, tipo: 'bienvenida', titulo: `Hola, soy ${await nombreEco()}`, frase: 'Contesto tus preguntas sobre Ecognia y te enseño cada módulo. ¿Empezamos por dónde está cada cosa? Toma un minuto.', accion: { tipo: 'recorrido', clave: 'general', txt: 'Enséñame' } });
  }
  if (saluda) {
    // El dinero no se enseña sin pedirlo: está en la esfera
    const dichas = r.tarjetas.filter((t) => !t.dinero).slice(0, 3);
    if (dichas.length) lista.push({ ...base, tipo: 'dia', titulo: 'Así va tu día', frase: dichas.map((t) => t.frase).join(' '), filas: pendientes.filter((t) => !dichas.includes(t)).map(fila) });
  } else {
    const quedan = pendientes.filter((t) => !FUERA_DEL_CIERRE.has(t.clave));
    if (e.cierre !== hoy && toca.cierre && quedan.length)
      lista.push({ ...base, tipo: 'cierre', titulo: 'Antes de terminar el día', frase: 'Esto queda por atender.', filas: quedan.map(fila) });
    for (const t of r.tarjetas) {
      // Sin saludo no se le ha contado nada todavía: lo que encuentra hoy es la medida, no algo nuevo
      const antes = e.vistos[t.clave] ?? (r.fallas.length || !saludado ? undefined : 0);
      if (!AVISA_AL_SUBIR.has(t.clave) || !t.aviso || antes === undefined || t.valor <= antes) continue;
      lista.push({ ...base, tipo: 'nuevo', clave: t.clave, valor: t.valor, titulo: `${t.titulo}: ${numero(t.valor - antes)} más`, frase: t.frase, accion: t.accion });
    }
  }
  if (e.semana !== lunes && (await veSemana(q))) {
    const s = await resumenSemana(q).catch((x: Error) => { console.error('[eco] semana', x.message); return null; });
    if (s) lista.push({ ...base, ...s, tipo: 'semana', tapada: true, accion: { tipo: 'modulo', clave: 'reportes', txt: 'Abrir Reportes' } });
  }
  // Lo que baja se anota ya; lo que el saludo cuenta es la medida solo cuando la persona lo cierra (marcarVisto). Si otra pestaña lo cambió entretanto, manda ella
  const vistos = alDia(e.vistos, r.tarjetas, !r.fallas.length);
  if (saluda) for (const k of Object.keys(vistos)) if (e.vistos[k] === undefined) delete vistos[k];
  if ([...AVISA_AL_SUBIR].some((k) => vistos[k] !== undefined && vistos[k] !== e.vistos[k]))
    await guardar(q.uid, 'vistos = vistos || :v::jsonb', { v: JSON.stringify(vistos), antes: JSON.stringify(e.vistos) }, 'AND vistos = :antes::jsonb');
  return { encendidos: true, novedades: lista };
}

async function guardar(uid: number, cambio: string, p: Record<string, unknown>, si = '') {
  await ej('INSERT INTO sistema.eco_avisos (usuario_id) VALUES (:uid) ON CONFLICT (usuario_id) DO NOTHING', { uid });
  await ej(`UPDATE sistema.eco_avisos SET ${cambio}, actualizado_en = now() WHERE usuario_id = :uid ${si}`, { ...p, uid });
}

/** La persona ya lo vio: no se le repite. Solo sobre lo suyo. */
export async function marcarVisto(q: Quien, cuerpo: unknown) {
  const i = vistoEcoSchema.parse(cuerpo), hoy = hoyRd(), { saludo } = await ajustesAspecto();
  if (i.tipo === 'nuevo') { if (AVISA_AL_SUBIR.has(i.clave)) await guardar(q.uid, 'vistos = vistos || jsonb_build_object(:k::text, :n::int)', { k: i.clave, n: i.valor }); }
  else if (i.tipo === 'bienvenida') await guardar(q.uid, 'bienvenida = now()', {});
  else if (i.tipo === 'opiniones') await guardar(q.uid, 'opiniones_vistas = now()', {});
  else if (i.tipo === 'semana') await guardar(q.uid, 'semana = :f::date', { f: lunesDe(hoy) });
  // Quien entra por primera vez ya de tarde acaba de oír sus pendientes: el cierre sobra
  else if (i.tipo === 'dia') {
    // Acaba de leer todo lo pendiente: desde aquí se mide lo nuevo
    const r = await resumenReciente(q);
    await guardar(q.uid, `dia = :f::date, vistos = vistos || :v::jsonb${horaRd() >= saludo.hora_cierre ? ', cierre = :f::date' : ''}`, { f: hoy, v: JSON.stringify(alDia({}, r.tarjetas, !r.fallas.length)) });
  }
  else await guardar(q.uid, 'cierre = :f::date', { f: hoy });
  return { ok: true };
}

export async function ajustar(q: Quien, cuerpo: unknown) {
  const { encendidos } = ajustarEcoSchema.parse(cuerpo);
  await guardar(q.uid, 'encendidos = :e', { e: encendidos });
  return { encendidos };
}

import { ECO_MEMORIA, type HechoEco, type MemoriaEco, type PedidoEco, type RecuerdoEco } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, puede, type Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { cual, decir, proponerla, TOPE, type Cuerpo } from './acciones-comun';
import { separar } from './cuando';
import { NOMBRES_COMUNES } from './nombres';
import { deTodo, type OrdenMemoria } from './ordenes-memoria';
import { claves } from './ordenes';
import { tapar } from './tapar';
import { normalizar, parecidas } from './texto';

/**
 * eco-20 · Lo que Eco recuerda de cada persona: cómo le gusta trabajar. Es solo suyo (ni el superadministrador lo ve), lo guarda con su «Sí,
 * hazlo» y lo puede borrar. A la bitácora va que cambió, no lo que dice.
 */
type Guardar = Extract<PedidoEco, { que: 'recuerdo_guardar' }>;
const TIT = 'Lo que recuerdo de ti';
const VER = { tipo: 'memoria', txt: 'Ver lo que recuerdo' } as const;

export const misRecuerdos = async (uid: number): Promise<RecuerdoEco[]> =>
  (await sel<RecuerdoEco>(`SELECT id::int, texto FROM sistema.eco_recuerdos WHERE usuario_id = :uid AND deleted_at IS NULL ORDER BY id DESC LIMIT ${ECO_MEMORIA.recuerdos}`, { uid })).map((r) => ({ id: Number(r.id), texto: r.texto }));
export const leerMemoria = async (q: Quien): Promise<MemoriaEco> => {
  const { disponible } = await import('./ia');
  const [ia, recuerdos] = await Promise.all([disponible(q), misRecuerdos(q.uid)]);
  return { puede: !!ia, recuerdos };
};

/**
 * Lo que sale a la IA en cada pregunta no puede nombrar a nadie. Más estricto que `tapar`: también mira al equipo, y «Rosa» o «Cruz» cuentan si
 * van con mayúscula a media frase o detrás de «a», «con», «para». Devuelve la palabra que molesta ('' si no se sabe cuál) o null. Si la base
 * no contesta, falla y no se guarda.
 */
export async function nombraAlguien(texto: string): Promise<string | null> {
  const { propios } = await tapar([texto]);
  if (propios[0] !== texto) return '';
  const p = separar(texto).filter((x) => x.n.length > 3).map((x) => ({ ...x, w: texto.slice(x.ini, x.fin), antes: texto.slice(0, x.ini) }));
  const dudosas = p.filter((x) => !/\b(?:en|sede|sucursal|calle|avenida|santo|san|santa)\s+$/i.test(x.antes)
    && ((/^\p{Lu}/u.test(x.w) && /[^\s.:;¡!¿?«"-]\s*$/.test(x.antes)) || /(?:^|\s)(?:a|con|para|llamen?|llama)\s+$/i.test(x.antes)));
  if (!dudosas.length) return null;
  const f = await sel<{ p: string }>(`SELECT DISTINCT w AS p FROM (SELECT nombre, apellido FROM clinico.pacientes UNION ALL SELECT nombre, NULL FROM seguridad.usuarios) x,
      unnest(string_to_array(sistema.sin_tildes(coalesce(x.nombre, '') || ' ' || coalesce(x.apellido, '')), ' ')) AS w WHERE w = ANY (:p::text[])`, { p: dudosas.map((x) => x.n) });
  const son = new Set(f.map((x) => x.p));
  return dudosas.find((x) => son.has(x.n) || (/^\p{Lu}/u.test(x.w) && NOMBRES_COMUNES.has(x.n)))?.w ?? null;
}
export const sinNombres = (quien: string) => `${quien ? `«${quien}» parece el nombre de una persona. ` : ''}Escríbelo sin nombres, cédulas, teléfonos ni correos: esto se le pasa a la IA.`;

export async function proponerRecuerdo(p: Guardar, q: Quien): Promise<Cuerpo> {
  const { disponible } = await import('./ia');
  if (!(await disponible(q))) return decir(TIT, 'Para recordar cómo te gusta trabajar hace falta la IA de pago, y ahora está apagada.');
  if (p.texto.length > ECO_MEMORIA.texto) return decir(TIT, `Eso es muy largo. Dímelo en menos de ${ECO_MEMORIA.texto} letras.`);
  const quien = await nombraAlguien(p.texto);
  if (quien !== null) return decir('Eso no lo puedo recordar', sinNombres(quien));
  const ya = await misRecuerdos(q.uid);
  if (ya.some((r) => normalizar(r.texto) === normalizar(p.texto))) return decir(TIT, 'Eso ya lo recuerdo.', { acciones: [VER] });
  if (ya.length >= ECO_MEMORIA.recuerdos) return decir(TIT, `Ya recuerdo ${ECO_MEMORIA.recuerdos} cosas de ti. Borra una para guardar otra.`, { acciones: [VER] });
  return proponerla({ pedido: p, titulo: 'Recordar esto de ti', filas: [{ txt: 'Recuerdo', valor: p.texto }] });
}

export async function proponerOlvido(id: number, q: Quien): Promise<Cuerpo> {
  const r = (await misRecuerdos(q.uid)).find((x) => x.id === id);
  return r ? proponerla({ pedido: { que: 'recuerdo_olvidar', id }, titulo: 'Olvidar esto', filas: [{ txt: 'Recuerdo', valor: r.texto }] }) : decir(TIT, 'Eso ya no lo recuerdo.', { acciones: [VER] });
}

export async function ordenMemoria(q: Quien, o: OrdenMemoria): Promise<Cuerpo> {
  if (o.que === 'recuerdo_guardar') return proponerRecuerdo(o, q);
  const l = await misRecuerdos(q.uid);
  if (!l.length) return decir(TIT, 'Todavía no recuerdo nada de ti. Dime, por ejemplo: «recuerda que prefiero las tareas a las 8 de la mañana».');
  if (o.que === 'recuerdos' || deTodo(o.resto)) return decir(TIT, `${o.que === 'recuerdos' ? '' : 'Borra lo que quieras en la lista.\n'}${l.map((r) => `· ${r.texto}`).join('\n')}`, { acciones: [VER] });
  const k = claves(o.resto), p = l.map((r) => { const w = normalizar(r.texto).split(' '); return { r, n: k.filter((x) => w.some((y) => y === x || (x.length > 4 && (y.startsWith(x) || parecidas(x, y))))).length }; });
  const mejor = Math.max(0, ...p.map((x) => x.n)), son = mejor && mejor >= k.length / 2 ? p.filter((x) => x.n === mejor).map((x) => x.r) : [];
  if (son.length === 1) return proponerOlvido(son[0]!.id, q);
  return son.length ? cual('¿Cuál olvido?', son.slice(0, TOPE).map((r) => ({ txt: r.texto, pedido: { que: 'recuerdo_olvidar', id: r.id } }))) : decir(TIT, 'No recuerdo nada con esas palabras.', { acciones: [VER] });
}

const anotar = (q: Quien, accion: string, que: string, id: number, p: Peticion) => registrarLog(q.uid, accion, 'eco', `Eco: ${que} un recuerdo propio`, p, { referencia: id });

export async function guardarRecuerdo(q: Quien, x: Guardar, p: Peticion): Promise<HechoEco> {
  // Se revisa otra vez: el pedido llega del navegador
  const c = await proponerRecuerdo(x, q);
  if (!c.propuesta) throw err(c.texto.replaceAll('**', ''), 422, 'texto');
  // El tope va en la misma orden: dos toques a la vez no lo pasan por mucho
  const f = await uno<{ id: number }>(`INSERT INTO sistema.eco_recuerdos (usuario_id, texto) SELECT :u, :t
    WHERE (SELECT count(*) FROM sistema.eco_recuerdos WHERE usuario_id = :u AND deleted_at IS NULL) < ${ECO_MEMORIA.recuerdos} RETURNING id::int`, { u: q.uid, t: x.texto });
  if (!f) throw err(`Ya recuerdo ${ECO_MEMORIA.recuerdos} cosas de ti. Borra una para guardar otra.`, 422, 'texto');
  await anotar(q, 'crear', 'guardó', Number(f.id), p);
  return { texto: 'Listo, lo recordaré.', accion: null, deshacer: { que: 'recuerdo_quitar', id: Number(f.id) } };
}

/** Solo lo suyo. */
export async function olvidar(q: Quien, id: number, p: Peticion): Promise<HechoEco> {
  if (!(await ej('UPDATE sistema.eco_recuerdos SET deleted_at = now() WHERE id = :id AND usuario_id = :u AND deleted_at IS NULL', { id, u: q.uid }))) throw err('Eso ya no lo recuerdo.', 404, 'no_encontrado');
  await anotar(q, 'eliminar', 'borró', id, p);
  // Lo olvidado se borra de verdad a los 90 días, como las preguntas
  await ej("DELETE FROM sistema.eco_recuerdos WHERE deleted_at < now() - interval '90 days'", {});
  return { texto: 'Listo, lo olvidé.', accion: null, deshacer: puede(q, 'puede_eco_ia') ? { que: 'recuerdo_devolver', id } : null };
}
export async function devolver(q: Quien, id: number, p: Peticion): Promise<void> {
  const n = await ej(`UPDATE sistema.eco_recuerdos SET deleted_at = NULL WHERE id = :id AND usuario_id = :u AND deleted_at IS NOT NULL
    AND (SELECT count(*) FROM sistema.eco_recuerdos WHERE usuario_id = :u AND deleted_at IS NULL) < ${ECO_MEMORIA.recuerdos}`, { id, u: q.uid });
  if (!n) throw err('Ese recuerdo ya no se puede recuperar.', 409, 'estado');
  await anotar(q, 'editar', 'recuperó', id, p);
}

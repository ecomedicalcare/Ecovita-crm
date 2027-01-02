import {
  PALABRA_BORRAR, TIPOS_PAPELERA, borrarPapeleraSchema, TOPE_VACIAR_PAPELERA, coincideTexto, nombreFilaPapelera, puedeBorrarPapelera, textoParaBorrar, tipoPapelera, vaciarPapeleraSchema,
  type RespuestaBorrarPapelera, type TipoPapelera,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { olvidarContadores } from '../marco/contadores';
import { registrarLog } from '../perfil/registro';
import { borrarDelDisco, colsArchivo, llaves, tieneId, type Llave } from './arbol';
import { aFila, err, sqlDe, tiposVisibles, unionTipos, type FilaBd, type Quien } from './comun';
import { VENCIDO } from './leer';
import { PARTES, SIN_LLAVE, SUELTAS, nombreDe } from './partes';

/**
 * Borrar para siempre desde la Papelera general (pap-4; Carlos, 1-ene-2027: solo el superadministrador, y lo protegido se
 * conserva 5 años). Cada elemento va en su propia transacción: se vuelve a mirar su protección con la fila bloqueada, se
 * borra él y lo que es parte suya, y si algo más lo usa no se borra nada. Los archivos salen del disco después, y la
 * bitácora guarda qué fue. Nunca toca lo fiscal: no es parte de ningún tipo (partes.ts), así que siempre frena.
 */
const SOLO_SUPER = 'Solo el superadministrador puede borrar para siempre.';
export function exigirSuper(q: Quien) { if (!puedeBorrarPapelera(q.claims.rol)) throw err(SOLO_SUPER, 403, 'sin_permiso'); }

/** Cada tabla que apunta a otra, con la llave declarada en la base o sin ella. */
const enlaces = async (c: Cliente): Promise<Llave[]> => [...await llaves(c), ...SIN_LLAVE];
const esParte = (clave: string, k: Llave) => PARTES[clave]!.some((p) => p === k.hijo || p === `${k.hijo}.${k.col}`);

interface Plan { pasos: { tabla: string; ids: number[] }[]; porLlave: { k: Llave; ids: number[] }[]; sueltas: { k: Llave; ids: number[] }[]; archivos: Set<string>; filas: number; frena: Set<string> }

async function planear(c: Cliente, clave: string, raiz: string, id: number): Promise<Plan> {
  const todas = await enlaces(c), visto = new Map<string, Set<number>>();
  const plan: Plan = { pasos: [], porLlave: [], sueltas: [], archivos: new Set(), filas: 0, frena: new Set() };
  const visitar = async (tabla: string, ids: number[]): Promise<void> => {
    const ya = visto.get(tabla) ?? new Set<number>(), nuevos = ids.filter((x) => !ya.has(x));
    if (!nuevos.length) return;
    nuevos.forEach((x) => ya.add(x));
    visto.set(tabla, ya);
    for (const col of await colsArchivo(c, tabla)) {
      for (const r of await sel<{ v: string }>(`SELECT ${col} AS v FROM ${tabla} WHERE id = ANY(:ids::bigint[]) AND nullif(${col}, '') IS NOT NULL`, { ids: nuevos }, c)) plan.archivos.add(r.v);
    }
    const hacia = todas.filter((k) => k.padre === tabla);
    const ajenas = hacia.filter((k) => !esParte(clave, k));
    // Una sola consulta: a una cuenta de usuario le apuntan más de 200 columnas
    const usadas = ajenas.length
      ? await sel<{ i: number }>(ajenas.map((k, i) => `SELECT ${i} AS i WHERE EXISTS (SELECT 1 FROM ${k.hijo} WHERE ${k.col} = ANY(:ids::bigint[]))`).join(' UNION ALL '), { ids: nuevos }, c) : [];
    for (const { i } of usadas) {
      const k = ajenas[Number(i)]!;
      if (SUELTAS.has(`${k.hijo}.${k.col}`)) plan.sueltas.push({ k, ids: nuevos }); else plan.frena.add(nombreDe(k.hijo));
    }
    for (const k of hacia.filter((x) => esParte(clave, x))) {
      if (!(await tieneId(c, k.hijo))) { plan.porLlave.push({ k, ids: nuevos }); continue; }
      await visitar(k.hijo, (await sel<{ id: number }>(`SELECT id::bigint AS id FROM ${k.hijo} WHERE ${k.col} = ANY(:ids::bigint[])`, { ids: nuevos }, c)).map((x) => Number(x.id)));
    }
    plan.pasos.push({ tabla, ids: nuevos }); // los hijos ya entraron: se borra en este orden
    plan.filas += nuevos.length;
  };
  await visitar(raiz, [id]);
  return plan;
}

async function ejecutar(c: Cliente, plan: Plan) {
  // Las versiones guardadas de recetas solo se dejan borrar así, y solo mientras dura esta transacción (migración 192)
  await uno(`SELECT set_config('ecognia.borrar_prueba', 'si', true)`, {}, c);
  for (const { k, ids } of plan.sueltas) await ej(`UPDATE ${k.hijo} SET ${k.col} = NULL WHERE ${k.col} = ANY(:ids::bigint[])`, { ids }, c);
  for (const { k, ids } of plan.porLlave) await ej(`DELETE FROM ${k.hijo} WHERE ${k.col} = ANY(:ids::bigint[])`, { ids }, c);
  for (const { tabla, ids } of plan.pasos) await ej(`DELETE FROM ${tabla} WHERE id = ANY(:ids::bigint[])`, { ids }, c);
}

const YA_NO = 'Ya no estaba en la papelera: alguien lo restauró o lo borró.';
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-DO', { timeZone: 'America/Santo_Domingo', day: '2-digit', month: '2-digit', year: 'numeric' });
const enUso = (x: string[]) => err(`Todavía lo usan: ${x.sort((a, b) => a.localeCompare(b, 'es')).join(', ')}. No se borró nada.`, 409, 'en_uso');

const tablaDe = (tipo: string) => sqlDe(tipo).desde.split(' ')[0]!;

async function uno1(q: Quien, x: TipoPapelera, id: number, p: Peticion, visto: { titulo: string | null }, comprobar?: (titulo: string) => void): Promise<Plan['pasos']> {
  const tabla = tablaDe(x.clave);
  const r = await tx(async (c) => {
    // Primero se bloquea: nadie la restaura ni la cambia mientras se decide
    await uno(`SELECT id FROM ${tabla} WHERE id = :id FOR UPDATE`, { id }, c);
    const f = await uno<FilaBd & Record<string, unknown>>(`SELECT * FROM (${unionTipos([x])}) u WHERE u.id = :id`, { id }, c);
    if (!f) throw err(YA_NO, 404, 'no_encontrado');
    const fila = aFila(f, q), pr = fila.proteccion;
    visto.titulo = nombreFilaPapelera(fila);
    comprobar?.(fila.titulo);
    if (!fila.puede_borrar) throw err(`${pr.motivo ?? 'Está protegido.'}${pr.destruible_desde ? ` Se podrá borrar desde el ${fecha(pr.destruible_desde)}.` : ''}`, 409, 'protegido');
    const plan = await planear(c, x.clave, tabla, id);
    if (plan.frena.size) throw enUso([...plan.frena]);
    await ejecutar(c, plan);
    // En la misma transacción: si no queda escrito quién lo borró, no se borra
    await registrarLog(q.uid, 'papelera_borrado_definitivo', 'papelera',
      `Borrado para siempre: ${x.nombre} ${fila.codigo ?? `#${id}`} · ${visto.titulo} (${plan.filas} fila(s), ${plan.archivos.size} archivo(s))`.slice(0, 500), p, { referencia: id, tx: c });
    return plan;
  });
  await borrarDelDisco(r.archivos);
  return r.pasos;
}

/** Al revés que al restaurar: primero lo que cuelga y al final quien lo sostiene (la consulta antes que su historia). */
const ULTIMO = ['consulta', 'evaluacion', 'historia', 'cita', 'item', 'articulo', 'ars', 'contacto', 'empresa', 'paciente', 'usuario'];
const turno = (tipo: string) => ULTIMO.indexOf(tipo);

async function borrarVarios(q: Quien, pedidos: { tipo: string; id: number }[], p: Peticion, { comprobar, lanzar, tope = Infinity }: { comprobar?: (titulo: string) => void; lanzar?: boolean; tope?: number } = {}): Promise<RespuestaBorrarPapelera & { intentos: number }> {
  const r: RespuestaBorrarPapelera = { ok: true, borrados: [], fallidos: [], msg: '' }, idos = new Set<string>();
  let intentos = 0;
  for (const e of [...pedidos].sort((a, b) => turno(a.tipo) - turno(b.tipo))) {
    if (r.borrados.length >= tope) break;
    intentos++;
    const visto = { titulo: null as string | null };
    try {
      for (const s of await uno1(q, tipoPapelera(e.tipo)!, e.id, p, visto, comprobar)) for (const id of s.ids) idos.add(`${s.tabla}:${id}`);
      r.borrados.push(e);
    } catch (x) {
      // La base frena lo que se enlazó en ese mismo instante
      const fallo = (x as { code?: string })?.code === '23503' ? enUso(['otros registros']) : x;
      if (lanzar) throw fallo;
      // Se fue con otro del mismo lote (la alergia con su historia)
      if (fallo instanceof HttpError && fallo.codigo === 'no_encontrado' && idos.has(`${tablaDe(e.tipo)}:${e.id}`)) { r.borrados.push(e); continue; }
      if (!(fallo instanceof HttpError)) console.error('[papelera] borrar', e.tipo, e.id, (fallo as Error).message);
      r.fallidos.push({ ...e, titulo: visto.titulo, motivo: fallo instanceof HttpError ? fallo.message : 'No se pudo borrar. Inténtalo otra vez.' });
    }
  }
  const n = r.borrados.length, k = r.fallidos.length;
  r.ok = n > 0;
  if (n) olvidarContadores();
  r.msg = (!n ? 'No se borró nada.' : n === 1 ? '1 elemento borrado para siempre.' : `${n} elementos borrados para siempre.`) + (k ? ` ${k === 1 ? '1 no se pudo borrar' : `${k} no se pudieron borrar`}.` : '');
  return { ...r, intentos };
}

const noCoincide = (pedido: string) => err(`Para confirmar, escribe «${pedido}» tal cual.`, 400, 'confirma');

/** `borrar` { elementos, confirma }: uno (con su nombre) o varios (con «BORRAR»). */
export async function borrar(q: Quien, i: Record<string, unknown>, p: Peticion): Promise<RespuestaBorrarPapelera> {
  exigirSuper(q);
  const d = borrarPapeleraSchema.safeParse(i);
  if (!d.success) throw err(d.error.issues[0]?.message ?? 'Datos no válidos.');
  const pedidos = [...new Map(d.data.elementos.map((e) => [`${e.tipo}:${e.id}`, e])).values()], uno = pedidos.length === 1;
  if (!uno && !coincideTexto(d.data.confirma, PALABRA_BORRAR)) throw noCoincide(PALABRA_BORRAR);
  const comprobar = (titulo: string) => { const t = textoParaBorrar([titulo]); if (!coincideTexto(d.data.confirma, t)) throw noCoincide(t); };
  const { intentos: _, ...r } = await borrarVarios(q, pedidos, p, uno ? { comprobar, lanzar: true } : {});
  return r;
}

/** Cuántos borra de una vez «Vaciar vencidos». Los que algo todavía usa no gastan el tope: si no, los mismos lo llenarían siempre. */
const TOPE_VACIAR = TOPE_VACIAR_PAPELERA, LEER_VACIAR = 2000;
/** `vaciar` { pestana, confirma }: lo que ya pasó su plazo y nada obliga a conservar, de una pestaña o de todas. */
export async function vaciar(q: Quien, i: Record<string, unknown>, p: Peticion): Promise<RespuestaBorrarPapelera> {
  exigirSuper(q);
  const d = vaciarPapeleraSchema.safeParse(i);
  if (!d.success) throw err(d.error.issues[0]?.message ?? 'Datos no válidos.');
  if (!coincideTexto(d.data.confirma, PALABRA_BORRAR)) throw noCoincide(PALABRA_BORRAR);
  const tipos = d.data.pestana === 'todo' ? [...TIPOS_PAPELERA] : tiposVisibles(q, d.data.pestana);
  const filas = await sel<{ tipo: string; id: number; n: number }>(`SELECT u.tipo, u.id, count(*) OVER ()::int AS n FROM (${unionTipos(tipos)}) u WHERE ${VENCIDO} ORDER BY u.deleted_at, u.id LIMIT ${LEER_VACIAR}`);
  if (!filas.length) throw err('No hay nada vencido que se pueda borrar.', 404, 'nada');
  const { intentos, ...r } = await borrarVarios(q, filas.map(({ tipo, id }) => ({ tipo, id })), p, { tope: TOPE_VACIAR });
  const faltan = filas[0]!.n - intentos;
  await registrarLog(q.uid, 'papelera_vaciado', 'papelera', `Papelera: vencidos de ${d.data.pestana === 'todo' ? 'todas las pestañas' : d.data.pestana} (${r.borrados.length} borrado(s), ${r.fallidos.length} sin borrar)`, p);
  if (faltan > 0) r.msg += ` Quedan ${faltan} vencidos: vuelve a vaciar para seguir.`;
  return r;
}

import { ECO_MEMORIA, PUBLICOS_GLOBO, guiaEcoSchema, idDe, probarGuiaSchema, type GuiaEco, type PanelGuias } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, num, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { ajustesIa } from './ia-ajustes';
import { nombraAlguien, sinNombres } from './memoria';
import { publicosDe } from './recorridos';
import { soloSuper } from './recorridos-ajustes';
import { normalizar, palabrasDe } from './texto';

/**
 * eco-20 · Las guías de trabajo: «cuando alguien falte a su cita, crea la tarea de llamarlo…». Las escribe el superadministrador (cada
 * cambio a la bitácora) y la IA las sigue sin que se las repitan. No dan permisos: cada paso revisa los de la persona.
 */
export const todas = (): Promise<GuiaEco[]> =>
  sel<GuiaEco>(`SELECT id::int, cuando, haz, publico, activa FROM sistema.eco_guias WHERE deleted_at IS NULL ORDER BY id LIMIT ${ECO_MEMORIA.guias}`);

/** Las encendidas que le tocan a esta persona, según su panel. */
export async function guiasDe(q: Quien): Promise<GuiaEco[]> {
  const l = (await todas()).filter((g) => g.activa);
  if (!l.some((g) => g.publico.length)) return l;
  const suyos = await publicosDe(q.uid, q.claims.rol);
  return l.filter((g) => !g.publico.length || g.publico.some((x) => suyos.has(x)));
}

/** Palabras que están en casi todas las guías: solas no dicen de cuál se habla. */
const COMUNES = new Set(palabrasDe('cita paciente persona tarea clínica día hora hoy'));
/** De qué más se puede estar hablando: «¿qué insumos faltan?» no es «alguien falte a su cita», salvo que la guía también lo diga. */
const OTROS = new Set(palabrasDe('factura insumo artículo producto empleado firma firmar gasto compra cheque nómina venta vacuna proveedor usuario informe documento dato requisito inventario caja'));
/** «Cuando…» se escribe en subjuntivo y se pregunta en pasado: «pague» y «pagó», «no venga» y «no vino», «pida» y «pidió». */
const plano = (norm: string) => norm
  .replace(/\b(?:me|nos|cuant[oa]s?|que|hace|hacen) faltan?\b|\bfaltan? (?:por|para|mucho|poco|algo)\b/g, ' ')
  .replace(/\bno (?:se )?(?:vin(?:o|ieron)|vengan?|asisti(?:o|eron)|asistan?|present(?:o|aron|en?)|llegaron|llego)\b(?! tarde)/g, 'falto')
  .replace(/\b(?:vin(?:o|ieron)|vengan?|asisti(?:o|eron)|asistan?|present(?:o|aron|en?))\b/g, 'vino1')
  .replace(/\bpag(?:uen?|an?|aron)\b/g, 'pago').replace(/\bpid(?:an?|en?|io|ieron)\b/g, 'pedir').replace(/\b(?:tengan?|tuvo|tuvieron|hayan?|hagan?|hizo|hicieron|sean?|esten?)\b/g, ' ').replace(/\bsal(?:gan?|io|ieron)\b/g, 'salir')
  .replace(/\b(\w{2,})gu(en?)\b/g, '$1g$2').replace(/\b(?!porque|aunque|parque)(\w{2,})qu(en?)\b/g, '$1c$2');
const NIEGA = /\b(?:no|sin|nunca)\b/;
/** ¿Esta pregunta trata de esa guía? «¿Quién faltó hoy?» con «alguien falte a su cita»: están todas sus palabras propias. Cómo se hace algo lo explica Eco. */
export function toca(pregunta: string, cuando: string): boolean {
  const p = plano(normalizar(pregunta)), g = plano(normalizar(cuando));
  if (/^(?:como|donde|por que|que es|que significa)\b/.test(p) || NIEGA.test(p) !== NIEGA.test(g)) return false;
  const dichas = new Set(palabrasDe(p)), todo = palabrasDe(g), propias = todo.filter((x) => !COMUNES.has(x)), busca = propias.length ? propias : todo;
  return busca.length > 0 && busca.every((x) => dichas.has(x)) && ![...dichas].some((x) => OTROS.has(x) && !todo.includes(x));
}
/** «Probar» en la guía: si esa pregunta la activa. */
export function probarGuia(q: Quien, cuerpo: unknown) {
  soloSuper(q);
  const i = probarGuiaSchema.parse(cuerpo);
  return Promise.resolve({ sigue: toca(i.texto, i.cuando) });
}

export async function leerGuias(): Promise<PanelGuias> {
  const [guias, { a, c }] = await Promise.all([todas(), ajustesIa()]);
  return { guias, lista: a.activa && a.sola && !!c.clave };
}

export async function guardarGuia(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const { id, ...g } = guiaEcoSchema.parse(cuerpo), v = { ...g, publico: PUBLICOS_GLOBO.filter((x) => g.publico.includes(x)) };
  const antes = id ? (await todas()).find((x) => x.id === id) : undefined;
  // Apagarla no pide revisar lo escrito: pudo llegar después un paciente que se llame así
  for (const campo of ['cuando', 'haz'] as const) {
    const quien = !antes || antes[campo] !== v[campo] || (v.activa && !antes.activa) ? await nombraAlguien(v[campo]) : null;
    if (quien !== null) throw new HttpError(422, sinNombres(quien), campo);
  }
  if (!id && (await num('SELECT count(*) FROM sistema.eco_guias WHERE deleted_at IS NULL')) >= ECO_MEMORIA.guias) throw new HttpError(422, `Ya hay ${ECO_MEMORIA.guias} guías. Quita una para agregar otra.`, 'cuando');
  const f = id
    ? await uno<{ id: number }>('UPDATE sistema.eco_guias SET cuando = :cuando, haz = :haz, publico = :publico::text[], activa = :activa, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL RETURNING id', { ...v, id })
    : await uno<{ id: number }>('INSERT INTO sistema.eco_guias (cuando, haz, publico, activa, creado_por) VALUES (:cuando, :haz, :publico::text[], :activa, :u) RETURNING id', { ...v, u: q.uid });
  if (!f) throw new HttpError(404, 'Esa guía ya no está. Actualiza la lista.', 'cuando');
  await registrarLog(q.uid, id ? 'editar' : 'crear', 'configuracion', `Eco: guía de trabajo #${f.id}`, p, { ...(antes ? { antes: { ...antes } } : {}), nuevos: v, referencia: Number(f.id) });
  return { ok: true, mensaje: id ? 'Guía guardada.' : 'Guía agregada.' };
}

export async function quitarGuia(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const id = idDe((cuerpo as { id?: unknown } | null)?.id);
  if (!(await ej('UPDATE sistema.eco_guias SET deleted_at = now() WHERE id = :id AND deleted_at IS NULL', { id }))) throw new HttpError(404, 'Esa guía ya no está.', 'id');
  await registrarLog(q.uid, 'eliminar', 'configuracion', `Eco: se quitó la guía de trabajo #${id}`, p, { referencia: id });
  return { ok: true, mensaje: 'Guía quitada.' };
}

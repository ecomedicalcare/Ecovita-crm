import { codigoItm } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { VIVO, err, exigir, log, n, s, type Quien } from './comun';

/**
 * Numeración ITM y clasificación por arrastre (reordenar_codigo, clasificar_items, renumerar_items, catalogo_salud del CRM).
 * Intercambiar: los dos cambian de código. Correr: toma el número del destino y los del medio se corren un lugar.
 */
const LOCK = "SELECT pg_advisory_xact_lock(hashtext('items_numero'))";
interface Cambio { id: number; numero: number; de: number; codigo?: string; codigo_antes?: string }

export async function reordenarCodigo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_items', 'No tienes permiso para cambiar códigos.');
  const id = Number(i.id) || 0, destino = Number(i.destino_id) || 0;
  let numero = Math.trunc(n(i.numero));
  const modo = ['intercambiar', 'correr'].includes(s(i.modo)) ? s(i.modo) : (await cfgTexto('item_orden_modo', 'intercambiar')) === 'correr' ? 'correr' : 'intercambiar';
  if (!id || (!destino && numero < 1)) throw err('Faltan datos para cambiar el código.');
  if (destino === id) throw err('Suelta el ítem sobre otro ítem.');
  const r = await tx(async (c) => {
    await ej(LOCK, {}, c);
    const a = await uno<{ id: number; nombre: string; num: number }>(`SELECT id::int, nombre, numero_secuencial::int AS num FROM finanzas.items i WHERE id = :id AND ${VIVO}`, { id }, c);
    if (!a) throw err('Ese ítem ya no está en el catálogo. Recarga la página.', 404, 'no_encontrado');
    const total = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${VIVO}`, {}, c))?.n ?? 0);
    let b: { id: number; nombre: string; num: number } | undefined;
    if (destino) {
      b = await uno<{ id: number; nombre: string; num: number }>(`SELECT id::int, nombre, numero_secuencial::int AS num FROM finanzas.items i WHERE id = :id AND ${VIVO}`, { id: destino }, c);
      if (!b) throw err('El ítem de destino ya no está en el catálogo. Recarga la página.', 404, 'no_encontrado');
      numero = b.num;
    } else {
      if (numero > total) throw err(`El código más alto posible es ${codigoItm(total)}.`);
      b = await uno<{ id: number; nombre: string; num: number }>(`SELECT id::int, nombre, numero_secuencial::int AS num FROM finanzas.items i WHERE numero_secuencial = :n AND id <> :id AND ${VIVO} ORDER BY id LIMIT 1`, { n: numero, id }, c);
    }
    const de = a.num;
    if (de === numero) return { a, b, de, cambios: [] as Cambio[] };
    const cambios: Cambio[] = [];
    if (modo === 'intercambiar' || !b) {
      await ej('UPDATE finanzas.items SET numero_secuencial = :n WHERE id = :id', { n: numero, id }, c);
      cambios.push({ id, numero, de });
      if (b) { await ej('UPDATE finanzas.items SET numero_secuencial = :n WHERE id = :id', { n: de, id: b.id }, c); cambios.push({ id: b.id, numero: de, de: numero }); }
    } else {
      const lo = Math.min(de, numero), hi = Math.max(de, numero), sube = de < numero;
      const mov = await sel<{ id: number; num: number }>(`UPDATE finanzas.items i SET numero_secuencial = numero_secuencial ${sube ? '- 1' : '+ 1'}
        WHERE ${VIVO} AND id <> :id AND numero_secuencial ${sube ? '> :lo AND numero_secuencial <= :hi' : '>= :lo AND numero_secuencial < :hi'} RETURNING id::int, numero_secuencial::int AS num`, { id, lo, hi }, c);
      await ej('UPDATE finanzas.items SET numero_secuencial = :n WHERE id = :id', { n: numero, id }, c);
      cambios.push({ id, numero, de }, ...mov.map((m) => ({ id: m.id, numero: m.num, de: sube ? m.num + 1 : m.num - 1 })));
    }
    return { a, b, de, cambios };
  });
  if (!r.cambios.length) return { msg: 'El código no cambió.', cambios: [], modo, de: r.de, a: numero };
  for (const x of r.cambios) { x.codigo = codigoItm(x.numero); x.codigo_antes = codigoItm(x.de); }
  const txt = `${codigoItm(r.de)} → ${codigoItm(numero)} «${r.a.nombre}»${r.b ? (modo === 'intercambiar' ? ` (intercambio con «${r.b.nombre}»)` : ` (se corrieron ${r.cambios.length - 1})`) : ''}`;
  await log(q, 'item_codigo', `Cambio de código: ${txt}`, p, id);
  return { msg: modo === 'intercambiar' && r.b ? `${codigoItm(numero)} ⇄ ${codigoItm(r.de)}: «${r.a.nombre}» y «${r.b.nombre}» cambiaron de código.`
    : `«${r.a.nombre}» ahora es ${codigoItm(numero)}${r.cambios.length > 1 ? ` y ${r.cambios.length - 1} ítem(s) se corrieron un lugar.` : '.'}`, cambios: r.cambios, modo, de: r.de, a: numero };
}

export async function clasificarItems(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_items', 'No tienes permiso para clasificar ítems.');
  const lista = (Array.isArray(i.cambios) ? i.cambios : []) as Record<string, unknown>[];
  if (!lista.length) throw err('No llegó qué ítems clasificar.');
  if (lista.length > 300) throw err('Máximo 300 ítems a la vez.');
  const cats = new Map((await sel<{ id: number; nombre: string }>('SELECT id::int, nombre FROM finanzas.item_categorias WHERE deleted_at IS NULL')).map((c) => [c.id, c.nombre]));
  const subs = new Map((await sel<{ id: number; cat: number; nombre: string }>('SELECT id::int, categoria_id::int AS cat, nombre FROM finanzas.item_subcategorias WHERE deleted_at IS NULL')).map((x) => [x.id, x]));
  const r = await tx(async (c) => {
    const antes: { id: number; categoria_id: number; subcategoria_id: number }[] = [];
    for (const x of lista) {
      const id = Number(x.id) || 0, sub = Number(x.subcategoria_id) || null;
      let cat = Number(x.categoria_id) || null;
      if (!id) continue;
      if (cat !== null && !cats.has(cat)) throw err('Esa categoría ya no existe. Recarga la página.');
      if (sub !== null) {
        const sx = subs.get(sub);
        if (!sx) throw err('Esa subcategoría ya no existe. Recarga la página.');
        if (cat === null) cat = sx.cat;
        if (sx.cat !== cat) throw err('La subcategoría no pertenece a esa categoría.');
      }
      const prev = await uno<{ cat: number | null; sub: number | null }>(`SELECT categoria_id::int AS cat, subcategoria_id::int AS sub FROM finanzas.items i WHERE id = :id AND ${VIVO} FOR UPDATE`, { id }, c);
      if (!prev) continue;
      antes.push({ id, categoria_id: prev.cat ?? 0, subcategoria_id: prev.sub ?? 0 });
      await ej('UPDATE finanzas.items SET categoria_id = :cat, subcategoria_id = :sub, actualizado_por = :u, actualizado_en = now() WHERE id = :id', { cat, sub, u: q.uid, id }, c);
    }
    return antes;
  });
  if (!r.length) throw err('Ningún ítem se pudo clasificar (¿se eliminaron?). Recarga la página.');
  const c0 = lista[0]!, sub0 = subs.get(Number(c0.subcategoria_id) || 0);
  const dest = sub0 ? `${cats.get(sub0.cat) ?? ''} › ${sub0.nombre}` : cats.get(Number(c0.categoria_id) || 0) ?? '';
  await log(q, 'item_clasificar', `${r.length} ítem(s) clasificados${dest ? ` en «${dest}»` : ''}`, p);
  return { msg: `${r.length === 1 ? 'Ítem movido' : `${r.length} ítems movidos`}${dest ? ` a «${dest}».` : '.'}`, antes: r, n: r.length, destino: dest };
}

export async function renumerarItems(q: Quien, p: Peticion) {
  exigir(q, 'puede_editar_items', 'No tienes permiso para ordenar la numeración.');
  const r = await tx(async (c) => {
    await ej(LOCK, {}, c);
    const x = await sel<{ id: number }>(`UPDATE finanzas.items i SET numero_secuencial = x.k FROM (SELECT id, row_number() OVER (ORDER BY numero_secuencial NULLS LAST, id)::int AS k
      FROM finanzas.items WHERE deleted_at IS NULL) x WHERE x.id = i.id AND i.numero_secuencial IS DISTINCT FROM x.k RETURNING i.id::int`, {}, c);
    const total = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${VIVO}`, {}, c))?.n ?? 0);
    return { cambian: x.length, total };
  });
  if (!r.cambian) return { cambian: 0, msg: 'La numeración ya estaba en orden: no cambió nada.' };
  await log(q, 'item_renumerar', `Numeración ITM ordenada sin huecos (${r.cambian} código(s) cambiaron)`, p);
  return { cambian: r.cambian, msg: `Listo: ${r.cambian} código(s) se ajustaron y ahora van de ${codigoItm(1)} a ${codigoItm(r.total)} sin huecos.` };
}

export async function saludCatalogo() {
  const uno0 = async (sql: string) => Number((await uno<{ n: number }>(sql))?.n ?? 0);
  const total = await uno0(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${VIVO}`);
  const max = await uno0(`SELECT coalesce(max(numero_secuencial), 0)::int AS n FROM finanzas.items i WHERE ${VIVO}`);
  const rep = await uno0(`SELECT coalesce(sum(k - 1), 0)::int AS n FROM (SELECT count(*) k FROM finanzas.items i WHERE ${VIVO} GROUP BY numero_secuencial HAVING count(*) > 1) t`);
  return {
    total, sin_categoria: await uno0(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${VIVO} AND (i.categoria_id IS NULL OR NOT EXISTS (SELECT 1 FROM finanzas.item_categorias c WHERE c.id = i.categoria_id AND c.deleted_at IS NULL))`),
    sin_subcat: await uno0(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${VIVO} AND i.subcategoria_id IS NULL AND EXISTS (SELECT 1 FROM finanzas.item_subcategorias s WHERE s.categoria_id = i.categoria_id AND s.deleted_at IS NULL)`),
    sin_unidad: await uno0(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${VIVO} AND i.unidad_id IS NULL`),
    sin_precio: await uno0(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${VIVO} AND coalesce(i.precio, 0) <= 0`),
    sin_duracion: await uno0(`SELECT count(*)::int AS n FROM finanzas.items i WHERE ${VIVO} AND i.tipo_item = 'servicio' AND coalesce(i.duracion_minutos, 0) <= 0`),
    en_inactiva: await uno0(`SELECT count(*)::int AS n FROM finanzas.items i JOIN finanzas.item_categorias c ON c.id = i.categoria_id WHERE ${VIVO} AND NOT coalesce(c.activo, true)`),
    cat_vacias: await uno0(`SELECT count(*)::int AS n FROM finanzas.item_categorias c WHERE c.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM finanzas.items i WHERE i.categoria_id = c.id AND ${VIVO})`),
    nombres_rep: await sel<{ nombre: string; n: number }>(`SELECT min(nombre) AS nombre, count(*)::int AS n FROM finanzas.items i WHERE ${VIVO} GROUP BY lower(trim(nombre)) HAVING count(*) > 1 ORDER BY 2 DESC LIMIT 8`),
    numeracion: { max, huecos: Math.max(0, max - total + rep), repetidos: rep, ok: max === total && !rep },
  };
}

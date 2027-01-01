import path from 'node:path';
import { rm } from 'node:fs/promises';
import { carpetaArchivos } from '@/lib/archivos';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, type Quien } from './comun';

/**
 * Borrar para siempre un paciente de PRUEBA y todo lo suyo (Carlos, 1-ene-2027: «mientras se valida con el abogado, una
 * forma de eliminar los pacientes de prueba, solo superadmin»). Es la excepción a P2: el expediente clínico real nunca se
 * destruye (RT 8.3 y 8.14 g). Por eso: solo el superadministrador, con su contraseña confirmada (la ruta lo pide), escribiendo
 * el nombre completo, y nunca si el paciente tiene algo fiscal (facturas, cobros con asiento, reclamos a ARS: DGII, 10 años).
 * Sigue las llaves foráneas hacia abajo desde el paciente (sus citas, historias, consultas, estudios…) y borra de lo más
 * hondo hacia arriba en una sola transacción. La bitácora no se toca nunca: ahí queda quién lo borró y cuántas filas.
 */

/** Lo fiscal o la bitácora: si el recorrido llega aquí, no se borra nada. */
const INTOCABLE = /^(ventas|contabilidad|tesoreria)\.|^finanzas\.(facturas|ars_reclamos|ars_lotes)$|^sistema\.auditoria$|^seguridad\./;
/** Columnas con rutas de archivos privados que se borran del disco después (fotos, imágenes, adjuntos, PDF). */
const COL_ARCHIVO = /^(foto|ruta|pdf_path|pdf_ruta|apostilla_ruta|archivo|ruta_archivo|ruta_miniatura|miniatura)$/;

interface Llave { hijo: string; col: string; padre: string }

async function llaves(c: Cliente): Promise<Llave[]> {
  return sel<Llave>(`SELECT k.conrelid::regclass::text AS hijo, a.attname AS col, k.confrelid::regclass::text AS padre
    FROM pg_constraint k JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
    JOIN pg_attribute r ON r.attrelid = k.confrelid AND r.attnum = k.confkey[1]
    WHERE k.contype = 'f' AND array_length(k.conkey, 1) = 1 AND r.attname = 'id'`, {}, c);
}

const tieneId = (c: Cliente, t: string) => uno<{ x: number }>(`SELECT 1 AS x FROM pg_attribute WHERE attrelid = :t::regclass AND attname = 'id' AND NOT attisdropped`, { t }, c);
const colsArchivo = (c: Cliente, t: string) => sel<{ c: string }>(`SELECT attname AS c FROM pg_attribute WHERE attrelid = :t::regclass AND attnum > 0 AND NOT attisdropped
  AND atttypid = 'text'::regtype`, { t }, c).then((r) => r.map((x) => x.c).filter((x) => COL_ARCHIVO.test(x)));

/** Por qué no se puede: lo fiscal del paciente (ventas.documentos.paciente_id no tiene llave foránea: se revisa aquí). */
async function bloqueoFiscal(c: Cliente, id: number): Promise<string | null> {
  const f = await uno<{ docs: number; citas: number; reclamos: number }>(`SELECT
    (SELECT count(*)::int FROM ventas.documentos d WHERE d.paciente_id = :id OR d.paciente_atendido_id = :id) AS docs,
    (SELECT count(*)::int FROM agenda.citas x WHERE x.paciente_id = :id AND (x.asiento_id IS NOT NULL OR x.venta_id IS NOT NULL)) AS citas,
    (SELECT count(*)::int FROM finanzas.ars_reclamos r WHERE r.paciente_id = :id) AS reclamos`, { id }, c);
  if (f?.docs) return `Tiene ${f.docs} documento(s) de venta (facturas, cotizaciones o borradores): lo fiscal no se borra. Anúlalos o bórralos antes.`;
  if (f?.citas) return `Tiene ${f.citas} cita(s) cobrada(s) con asiento contable: lo contable no se borra.`;
  if (f?.reclamos) return `Tiene ${f.reclamos} reclamo(s) a la ARS: lo fiscal no se borra.`;
  return null;
}

interface Plan { orden: { tabla: string; ids: number[] }[]; archivos: Set<string>; filas: number }

/** Recorre hacia abajo: por cada tabla que apunta a la actual, sus filas, y así hasta el fondo. */
async function planear(c: Cliente, raiz: number): Promise<Plan> {
  const todas = await llaves(c), plan: Plan = { orden: [], archivos: new Set(), filas: 0 }, visto = new Map<string, Set<number>>();
  const visitar = async (tabla: string, ids: number[], hondo: number): Promise<void> => {
    const ya = visto.get(tabla) ?? new Set<number>(), nuevos = ids.filter((x) => !ya.has(x));
    if (!nuevos.length) return;
    if (INTOCABLE.test(tabla)) throw err(`Tiene datos en ${tabla} (fiscal, contable o de seguridad): no se borra nada.`, 409, 'protegido');
    if (hondo > 8) throw err('El paciente tiene datos demasiado enlazados para borrarlo solo. Pide ayuda a soporte.', 409, 'protegido');
    nuevos.forEach((x) => ya.add(x)); visto.set(tabla, ya);
    for (const col of await colsArchivo(c, tabla)) {
      for (const r of await sel<{ v: string }>(`SELECT ${col} AS v FROM ${tabla} WHERE id = ANY(:ids::bigint[]) AND nullif(${col}, '') IS NOT NULL`, { ids: nuevos }, c)) plan.archivos.add(r.v);
    }
    for (const k of todas.filter((x) => x.padre === tabla)) {
      if (!(await tieneId(c, k.hijo))) {
        if (INTOCABLE.test(k.hijo) && (await uno(`SELECT 1 FROM ${k.hijo} WHERE ${k.col} = ANY(:ids::bigint[]) LIMIT 1`, { ids: nuevos }, c)))
          throw err(`Tiene datos en ${k.hijo}: no se borra nada.`, 409, 'protegido');
        continue; // sin id: nadie le apunta; se borra con su padre (abajo, por la llave)
      }
      const hijos = (await sel<{ id: number }>(`SELECT id::bigint AS id FROM ${k.hijo} WHERE ${k.col} = ANY(:ids::bigint[])`, { ids: nuevos }, c)).map((x) => Number(x.id));
      if (hijos.length) await visitar(k.hijo, hijos, hondo + 1);
    }
    plan.orden.push({ tabla, ids: nuevos });
    plan.filas += nuevos.length;
  };
  await visitar('clinico.pacientes', [raiz], 0);
  return plan;
}

/** Borra lo hondo primero (el orden del plan ya pone a cada hijo antes que su padre) y las filas sin id por su llave. */
async function ejecutar(c: Cliente, plan: Plan) {
  // Las versiones guardadas de recetas no se dejan borrar salvo aquí, y solo mientras dura esta transacción (migración 192)
  await uno(`SELECT set_config('ecognia.borrar_prueba', 'si', true)`, {}, c);
  const todas = await llaves(c);
  for (const { tabla, ids } of plan.orden) {
    for (const k of todas.filter((x) => x.padre === tabla)) if (!(await tieneId(c, k.hijo))) await ej(`DELETE FROM ${k.hijo} WHERE ${k.col} = ANY(:ids::bigint[])`, { ids }, c);
    await ej(`DELETE FROM ${tabla} WHERE id = ANY(:ids::bigint[])`, { ids }, c);
  }
}

async function borrarDelDisco(rutas: Set<string>) {
  const base = carpetaArchivos();
  for (const r of rutas) {
    const abs = path.resolve(base, r.replace(/^\/+/, ''));
    if (abs.startsWith(base + path.sep)) await rm(abs, { force: true }).catch(() => undefined);
  }
}

export async function borrarPacientePrueba(q: Quien, i: Record<string, unknown>, p: Peticion) {
  if (q.claims.rol !== 'superadmin') throw err('Solo el superadministrador puede borrar pacientes para siempre.', 403, 'sin_permiso');
  const id = Number(i.id) || 0, escrito = String(i.nombre ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!id) throw err('Falta el paciente.');
  const r = await tx(async (c) => {
    const pac = await uno<{ codigo: string | null; nombre: string }>(`SELECT codigo, trim(coalesce(nombre, '') || ' ' || coalesce(apellido, '')) AS nombre
      FROM clinico.pacientes WHERE id = :id FOR UPDATE`, { id }, c);
    if (!pac) throw err('Ese paciente ya no existe.', 404, 'no_encontrado');
    if (escrito !== pac.nombre.replace(/\s+/g, ' ').toLowerCase()) throw err(`Escribe el nombre completo tal cual: «${pac.nombre}».`, 400, 'nombre');
    const fiscal = await bloqueoFiscal(c, id);
    if (fiscal) throw err(fiscal, 409, 'protegido');
    const plan = await planear(c, id);
    await ejecutar(c, plan);
    return { pac, plan };
  });
  await borrarDelDisco(r.plan.archivos);
  const tablas = new Set(r.plan.orden.map((x) => x.tabla)).size;
  await registrarLog(q.uid, 'paciente_borrado_definitivo', 'papelera',
    `Paciente de prueba borrado para siempre: ${r.pac.codigo ?? `#${id}`} ${r.pac.nombre} (${r.plan.filas} fila(s) en ${tablas} tabla(s), ${r.plan.archivos.size} archivo(s))`, p, { referencia: id });
  return { ok: true, filas: r.plan.filas, tablas, archivos: r.plan.archivos.size, msg: `«${r.pac.nombre}» y todo lo suyo se borraron para siempre.` };
}

import { z } from 'zod';
import { celda, exigirEsquema } from '@/lib/esquema';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { borrarDelDisco, colsArchivo, llaves, tieneId, type Llave } from './arbol';
import { err, sqlDe, type Quien } from './comun';
import { SIN_LLAVE } from './partes';

/**
 * Borrar para siempre un paciente de PRUEBA y todo lo suyo (Carlos, 1-ene-2027: «mientras se valida con el abogado, una
 * forma de eliminar los pacientes de prueba, solo superadmin»). Es la excepción a P2: el expediente clínico real nunca se
 * destruye (RT 8.3 y 8.14 g). Por eso: solo el superadministrador, con su contraseña confirmada (la ruta lo pide), escribiendo
 * el nombre completo, nunca si tiene algo firmado o emitido (Carlos, 1-ene-2027) y nunca si el paciente tiene algo fiscal (facturas, cobros con asiento, reclamos a ARS: DGII, 10 años).
 * Sigue las llaves foráneas hacia abajo desde el paciente (sus citas, historias, consultas, estudios…) y borra de lo más
 * hondo hacia arriba en una sola transacción. La bitácora no se toca nunca: ahí queda quién lo borró y cuántas filas.
 */

/** Lo fiscal o la bitácora: si el recorrido llega aquí, no se borra nada. */
const INTOCABLE = /^(ventas|contabilidad|tesoreria)\.|^finanzas\.(facturas|ars_reclamos|ars_lotes)$|^agenda\.cita_pagos$|^sistema\.auditoria$|^seguridad\./;
/** No es suyo aunque le apunte (la imagen de otra persona propuesta para su estudio, el contacto de facturación): solo se suelta. */
const SE_SUELTA = new Set(['pacs.sin_asignar.estudio_propuesto', 'finanzas.contactos.paciente_id']);
const enlaces = async (c: Cliente): Promise<Llave[]> => [...await llaves(c), ...SIN_LLAVE];
/** Por qué no se puede: lo fiscal del paciente (ventas.documentos.paciente_id no tiene llave foránea: se revisa aquí). */
async function bloqueoFiscal(c: Cliente, id: number): Promise<string | null> {
  const f = await uno<{ docs: number; citas: number; reclamos: number }>(`SELECT
    (SELECT count(*)::int FROM ventas.documentos d WHERE d.paciente_id = :id OR d.paciente_atendido_id = :id) AS docs,
    (SELECT count(*)::int FROM agenda.citas x WHERE x.paciente_id = :id AND ${sqlDe('cita').nunca!.si}) AS citas,
    (SELECT count(*)::int FROM finanzas.ars_reclamos r WHERE r.paciente_id = :id) AS reclamos`, { id }, c);
  if (f?.docs) return `Tiene ${f.docs} documento(s) de venta (facturas, cotizaciones o borradores): lo fiscal no se borra. Anúlalos o bórralos antes.`;
  if (f?.citas) return `Tiene ${f.citas} cita(s) cobrada(s) o facturada(s): lo contable no se borra.`;
  if (f?.reclamos) return `Tiene ${f.reclamos} reclamo(s) a la ARS: lo fiscal no se borra.`;
  return null;
}

/** Lo firmado o emitido de cada tipo, vivo o en la papelera: la misma condición que lo protege allí (tipos-sql.ts). */
const DE_SU_HISTORIA = 'x.historia_clinica_id IN (SELECT h.id FROM clinico.historias_clinicas h WHERE h.paciente_id = :id)';
const FIRMADO: readonly [tipo: string, nombre: string, suyo: string][] = [
  ['evaluacion', 'evaluaciones firmadas', 'x.paciente_id = :id'], ['consulta', 'consultas cerradas', DE_SU_HISTORIA], ['indicacion', 'recetas u órdenes emitidas', 'x.paciente_id = :id'],
  ['certificado', 'certificados emitidos', 'x.paciente_id = :id'], ['nota', 'notas firmadas', 'x.paciente_id = :id'], ['medico_legal', 'documentos firmados', 'x.paciente_id = :id'],
  ['estudio_pacs', 'informes de imágenes firmados', 'x.paciente_id = :id'],
];
async function bloqueoFirmado(c: Cliente, id: number): Promise<string | null> {
  const f = await sel<{ i: number }>(FIRMADO.map(([tipo, , suyo], i) => {
    const q = sqlDe(tipo);
    return `SELECT ${i} AS i WHERE EXISTS (SELECT 1 FROM ${q.desde.split(' ')[0]} x WHERE ${suyo} AND ${q.expediente!.si})`;
  }).join(' UNION ALL '), { id }, c);
  if (!f.length) return null;
  return `Tiene ${f.map((x) => FIRMADO[Number(x.i)]![1]).join(', ')}: eso se conserva 5 años, así que no se trata como paciente de prueba. No se borró nada.`;
}

interface Plan { sueltas: { k: Llave; ids: number[] }[]; orden: { tabla: string; ids: number[] }[]; archivos: Set<string>; filas: number }

/** Recorre hacia abajo: por cada tabla que apunta a la actual, sus filas, y así hasta el fondo. */
async function planear(c: Cliente, raiz: number): Promise<Plan> {
  const todas = await enlaces(c), plan: Plan = { sueltas: [], orden: [], archivos: new Set(), filas: 0 }, visto = new Map<string, Set<number>>();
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
      if (SE_SUELTA.has(`${k.hijo}.${k.col}`)) { plan.sueltas.push({ k, ids: nuevos }); continue; }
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
  const todas = await enlaces(c);
  for (const { k, ids } of plan.sueltas) await ej(`UPDATE ${k.hijo} SET ${k.col} = NULL WHERE ${k.col} = ANY(:ids::bigint[])`, { ids }, c);
  for (const { tabla, ids } of plan.orden) {
    for (const k of todas.filter((x) => x.padre === tabla)) if (!(await tieneId(c, k.hijo))) await ej(`DELETE FROM ${k.hijo} WHERE ${k.col} = ANY(:ids::bigint[])`, { ids }, c);
    await ej(`DELETE FROM ${tabla} WHERE id = ANY(:ids::bigint[])`, { ids }, c);
  }
}

export async function borrarPacientePrueba(q: Quien, cuerpo: unknown, p: Peticion) {
  const i = exigirEsquema(z.object({ id: celda, nombre: celda }), cuerpo); // N3-03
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
    const firmado = await bloqueoFirmado(c, id);
    if (firmado) throw err(firmado, 409, 'protegido');
    const plan = await planear(c, id);
    await ejecutar(c, plan);
    const tablas = new Set(plan.orden.map((x) => x.tabla)).size;
    // En la misma transacción: si no queda escrito quién lo borró, no se borra
    await registrarLog(q.uid, 'paciente_borrado_definitivo', 'papelera',
      `Paciente de prueba borrado para siempre: ${pac.codigo ?? `#${id}`} ${pac.nombre} (${plan.filas} fila(s) en ${tablas} tabla(s), ${plan.archivos.size} archivo(s))`, p, { referencia: id, tx: c });
    return { pac, plan, tablas };
  });
  await borrarDelDisco(r.plan.archivos);
  return { ok: true, filas: r.plan.filas, tablas: r.tablas, archivos: r.plan.archivos.size, msg: `«${r.pac.nombre}» y todo lo suyo se borraron para siempre.` };
}

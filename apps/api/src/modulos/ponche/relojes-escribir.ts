import { randomBytes } from 'node:crypto';
import { codigoRelojSchema, importarRelojSchema, normalizarCodigo, relojSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { duplicado, idDe, validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { exigirPonche, huellaDe } from './comun';
import { COLUMNAS_RELOJ, ingresarMarcas, type RelojDb } from './reloj-ingresar';

/** Escrituras de Parámetros › Relojes (pon-3a, R1, R2, R5, R8): solo con puede_gestionar_ponche y siempre a la bitácora. */
const M = 'ponche';
const nuevaLlave = () => randomBytes(24).toString('base64url');

export async function guardarReloj(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const r = validar(relojSchema, i);
  const conLlave = r.conexion === 'api' || r.conexion === 'http';
  const llave = conLlave ? nuevaLlave() : null;
  const v = { ...r, id: r.id ?? 0, u: q.uid, h: llave ? huellaDe(llave) : null };
  let id = r.id ?? 0; let dar: string | null = null;
  try {
    if (r.id) {
      const antes = await uno<{ tiene: boolean }>(`SELECT llave_huella IS NOT NULL AS tiene FROM nomina.relojes_ponche WHERE id = :id AND deleted_at IS NULL`, v);
      if (!antes) throw new HttpError(404, 'Reloj no encontrado.', 'no_encontrado');
      // la llave se da al crear o al pasar a una conexión que la usa; después solo con «Nueva llave»
      dar = conLlave && !antes.tiene ? llave : null;
      await ej(`UPDATE nomina.relojes_ponche SET nombre = :nombre, sucursal_id = :sucursal_id, conexion = :conexion, serie = :serie, marca = :marca,
        modelo = :modelo, zona = :zona, usa_teclas = :usa_teclas, ip_permitida = :ip_permitida, activo = :activo, actualizado_en = now()
        ${dar ? ', llave_huella = :h' : conLlave ? '' : ', llave_huella = NULL'} WHERE id = :id`, v);
    } else {
      dar = llave;
      id = (await uno<{ id: number }>(`INSERT INTO nomina.relojes_ponche (nombre, sucursal_id, conexion, serie, marca, modelo, zona, usa_teclas, ip_permitida, activo, llave_huella, creado_por)
        VALUES (:nombre, :sucursal_id, :conexion, :serie, :marca, :modelo, :zona, :usa_teclas, :ip_permitida, :activo, :h, :u) RETURNING id::int`, v))!.id;
    }
  } catch (e) { duplicado(e, 'Ya hay un reloj con ese nombre o ese número de serie.', 'serie'); }
  await registrarLog(q.uid, 'reloj', M, `Reloj «${r.nombre}» ${r.id ? 'editado' : 'agregado'} (${r.conexion})`, p, { nuevos: r, referencia: id });
  return { mensaje: r.id ? 'Reloj guardado.' : 'Reloj agregado.', id, llave: dar };
}

export async function cambiarLlave(q: Quien, i: { id?: unknown }, p: Peticion) {
  exigirPonche(q);
  const id = idDe(i.id); const llave = nuevaLlave();
  const ok = await ej(`UPDATE nomina.relojes_ponche SET llave_huella = :h, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL AND conexion IN ('api', 'http')`,
    { id, h: huellaDe(llave) });
  if (!ok) throw new HttpError(404, 'Este reloj no usa llave.', 'no_encontrado');
  await registrarLog(q.uid, 'reloj_llave', M, 'Nueva llave de reloj (la anterior deja de servir)', p, { referencia: id });
  return { mensaje: 'Nueva llave creada: la anterior ya no sirve.', llave };
}

export async function borrarReloj(q: Quien, i: { id?: unknown }, p: Peticion) {
  exigirPonche(q);
  const id = idDe(i.id);
  // sus marcas se quedan (son inmutables); solo deja de recibir
  const ok = await ej(`UPDATE nomina.relojes_ponche SET deleted_at = now(), deleted_by = :u, activo = false WHERE id = :id AND deleted_at IS NULL`, { id, u: q.uid });
  if (!ok) throw new HttpError(404, 'Reloj no encontrado.', 'no_encontrado');
  await registrarLog(q.uid, 'reloj_borrar', M, 'Reloj quitado (sus marcas se conservan)', p, { referencia: id });
  return { mensaje: 'Reloj quitado. Sus marcas se conservan.' };
}

/** Pasa a marcas lo que esperaba con ese código (R2), reloj por reloj. */
async function repasar(codigo: string, reloj: number | null, uid: number): Promise<number> {
  const pend = await sel<RelojDb & { codigo: string; hora: string; estado: string | null }>(`SELECT r.id::int, r.nombre, r.sucursal_id::int, r.zona, r.usa_teclas, r.conexion,
      d.codigo, to_char(d.hora AT TIME ZONE r.zona, 'YYYY-MM-DD HH24:MI:SS') AS hora, d.estado
    FROM nomina.marcas_sin_dueno d JOIN nomina.relojes_ponche r ON r.id = d.reloj_id
    WHERE d.resuelta_en IS NULL AND d.codigo = :c ${reloj ? 'AND d.reloj_id = :r' : ''}`, { c: codigo, r: reloj ?? 0 });
  let n = 0;
  for (const rid of new Set(pend.map((x) => x.id))) {
    const filas = pend.filter((x) => x.id === rid);
    n += (await ingresarMarcas(filas[0]!, filas.map(({ codigo: c, hora, estado }) => ({ codigo: c, hora, estado })), 'archivo')).guardadas;
    await ej(`UPDATE nomina.marcas_sin_dueno SET resuelta_en = now(), resuelta_por = :u WHERE reloj_id = :r AND codigo = :c AND resuelta_en IS NULL`, { u: uid, r: rid, c: codigo });
  }
  return n;
}

export async function guardarCodigo(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const c = validar(codigoRelojSchema, i);
  try {
    if (!c.reloj_id) await ej(`UPDATE nomina.empleados SET codigo_reloj = :codigo WHERE id = :empleado_id AND deleted_at IS NULL`, c);
    else if (!c.codigo) await ej(`DELETE FROM nomina.reloj_codigos WHERE reloj_id = :reloj_id AND empleado_id = :empleado_id`, c);
    else await ej(`INSERT INTO nomina.reloj_codigos (reloj_id, empleado_id, codigo) VALUES (:reloj_id, :empleado_id, :codigo)
      ON CONFLICT (reloj_id, empleado_id) DO UPDATE SET codigo = EXCLUDED.codigo`, c);
  } catch (e) { duplicado(e, 'Ese código ya lo tiene otra persona.', 'codigo'); }
  await registrarLog(q.uid, 'reloj_codigo', M, `Código del reloj: ${c.codigo ?? '(sin código)'}${c.reloj_id ? ' en un reloj' : ''}`, p, { referencia: c.empleado_id, nuevos: c });
  const n = c.codigo ? await repasar(c.codigo, c.reloj_id, q.uid) : 0;
  return { mensaje: `Código guardado.${n ? ` ${n === 1 ? 'Se le asignó 1 marca que esperaba' : `Se le asignaron ${n} marcas que esperaban`} dueño.` : ''}` };
}

export async function descartarSinDueno(q: Quien, i: { reloj_id?: unknown; codigo?: unknown }, p: Peticion) {
  exigirPonche(q);
  const r = idDe(i.reloj_id, 'reloj_id'); const c = normalizarCodigo(String(i.codigo ?? ''));
  const n = await ej(`UPDATE nomina.marcas_sin_dueno SET descartada = true, resuelta_en = now(), resuelta_por = :u
    WHERE reloj_id = :r AND codigo = :c AND resuelta_en IS NULL`, { r, c, u: q.uid });
  if (!n) throw new HttpError(404, 'No hay marcas pendientes con ese código.', 'no_encontrado');
  await registrarLog(q.uid, 'reloj_descartar', M, `Descartó ${n} marcas del código ${c} (sin dueño)`, p, { referencia: r });
  return { mensaje: `${n} marca${n === 1 ? '' : 's'} descartada${n === 1 ? '' : 's'}.` };
}

/** Archivo del reloj (R1): la web lo lee con el mapeo de columnas y manda las filas; el mapeo se recuerda por reloj. */
export async function importarArchivo(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const d = validar(importarRelojSchema, i);
  const reloj = await uno<RelojDb>(`SELECT ${COLUMNAS_RELOJ} FROM nomina.relojes_ponche WHERE id = :id AND deleted_at IS NULL`, { id: d.reloj_id });
  if (!reloj) throw new HttpError(404, 'Reloj no encontrado.', 'no_encontrado');
  if (d.mapeo) await ej(`UPDATE nomina.relojes_ponche SET columnas = :m::jsonb WHERE id = :id`, { m: JSON.stringify(d.mapeo), id: reloj.id });
  const r = await ingresarMarcas(reloj, d.filas, 'archivo');
  await registrarLog(q.uid, 'reloj_importar', M, `Archivo del reloj «${reloj.nombre}»: ${r.mensaje}`, p, { referencia: reloj.id, nuevos: { ...r, filas: d.filas.length } });
  return r;
}

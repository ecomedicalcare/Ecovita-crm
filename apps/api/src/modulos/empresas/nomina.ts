import type { ImportarNomina, LoteNomina } from '@ecovita/shared';
import { pacienteSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { insertarFicha } from '../pacientes/guardar';
import { docClave, fechaNomina, revisarNomina, sexoNomina, siNo } from './nomina-revisar';

/**
 * Importar la nómina de una empresa (empresas-3, plan-empresas §6.5 y §6.6): un lote con número, bitácora y resumen.
 * Nuevos → paciente nuevo ya vinculado; existentes → se vinculan (nunca se duplican); los de otra empresa solo se pasan si
 * se pide; «ya no labora» a los que faltan si se pide. Todo el lote se puede deshacer.
 */
const nulo = (v: string) => (v.trim() ? v.trim() : null);

export async function importarNomina(yo: number, empresa: number, d: ImportarNomina, p: Peticion) {
  const previa = await revisarNomina(empresa, d.filas);
  const porFila = new Map(d.filas.map((f) => [f.fila, f]));
  const c = { nuevos: 0, vinculados: 0, actualizados: 0, omitidos: 0, bajas: 0 };
  const lote = await tx(async (t) => {
    const l = await uno<{ id: number }>('INSERT INTO ocupacional.importaciones (empresa_id, archivo, creado_por) VALUES (:e, :a, :yo) RETURNING id::int',
      { e: empresa, a: d.archivo.slice(0, 200), yo }, t);
    const id = l!.id;
    for (const r of previa.filas) {
      const f = porFila.get(r.fila)!;
      const extra = { riesgo: siNo(f.riesgo), ingreso: fechaNomina(f.ingreso), tipo: nulo(f.examen), e: empresa, lote: id };
      if (r.accion === 'omitir' || (r.accion === 'mover' && !d.mover)) { c.omitidos++; continue; }
      if (r.accion === 'nuevo') {
        const doc = f.documento.trim(), ced = /^\d{11}$/.test(docClave(doc));
        const datos = pacienteSchema.parse({ nombre: f.nombres, apellido: f.apellidos, sexo: sexoNomina(f.sexo), docTipo: ced ? 'cedula' : 'pasaporte',
          cedula: ced ? doc : '', pasaporte: ced ? '' : doc, fechaNacimiento: fechaNomina(f.nacimiento) ?? '', telefono: f.telefono.slice(0, 20),
          email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.correo.trim()) ? f.correo.trim() : '', empresaId: empresa, cargo: f.cargo, area: f.area });
        try {
          const n = await insertarFicha(t, yo, datos);
          await ej(`UPDATE ocupacional.empleados SET importacion_id = :lote, paciente_creado = true, puesto_riesgo = :riesgo, fecha_ingreso = :ingreso::date,
              tipo_examen = :tipo, actualizado_en = now() WHERE empresa_id = :e AND paciente_id = :pid AND deleted_at IS NULL`, { ...extra, pid: n.id }, t);
          c.nuevos++;
        } catch { c.omitidos++; }
        continue;
      }
      const pid = r.paciente_id!;
      const antes = await uno<{ e: number | null }>('SELECT empresa_id::int AS e FROM clinico.pacientes WHERE id = :pid', { pid }, t);
      await ej(`UPDATE clinico.pacientes SET empresa_id = :e, cargo = coalesce(:cargo, cargo), area = coalesce(:area, area) WHERE id = :pid`,
        { e: empresa, cargo: nulo(f.cargo), area: nulo(f.area), pid }, t);
      const nuevo = r.accion !== 'actualizar';
      await ej(`UPDATE ocupacional.empleados SET puesto_riesgo = :riesgo OR puesto_riesgo, fecha_ingreso = coalesce(:ingreso::date, fecha_ingreso),
          tipo_examen = coalesce(:tipo, tipo_examen), actualizado_en = now()
          ${nuevo ? ', importacion_id = :lote, paciente_creado = false, empresa_anterior = :ant, baja_lote = NULL' : ''}
        WHERE empresa_id = :e AND paciente_id = :pid AND deleted_at IS NULL`, { ...extra, pid, ant: antes?.e ?? null }, t);
      if (nuevo) c.vinculados++; else c.actualizados++;
    }
    if (d.bajas) {
      const docs = d.filas.map((f) => docClave(f.documento)).filter(Boolean);
      const fuera = await sel<{ pid: number }>(`SELECT m.paciente_id::int AS pid FROM ocupacional.empleados m JOIN clinico.pacientes p ON p.id = m.paciente_id
         WHERE m.empresa_id = :e AND m.estado = 'activo' AND m.deleted_at IS NULL AND m.importacion_id IS DISTINCT FROM :lote
           AND NOT (upper(translate(coalesce(p.cedula, ''), '- ./', '')) = ANY(:docs::text[]) OR upper(translate(coalesce(p.pasaporte, ''), '- ./', '')) = ANY(:docs::text[]))`,
        { e: empresa, lote: id, docs }, t);
      // Todas las bajas en 2 consultas (arq-3, N4)
      const pids = fuera.map((x) => x.pid);
      if (pids.length) {
        await ej('UPDATE clinico.pacientes SET empresa_id = NULL, cargo = NULL, area = NULL WHERE id = ANY(:pids::bigint[]) AND empresa_id = :e', { pids, e: empresa }, t);
        await ej(`UPDATE ocupacional.empleados SET estado = 'baja', fecha_baja = current_date, baja_lote = :lote, actualizado_en = now()
          WHERE empresa_id = :e AND paciente_id = ANY(:pids::bigint[]) AND deleted_at IS NULL`, { pids, e: empresa, lote: id }, t);
      }
      c.bajas += pids.length;
    }
    await ej(`UPDATE ocupacional.importaciones SET nuevos = :nuevos, vinculados = :vinculados, actualizados = :actualizados, omitidos = :omitidos, bajas = :bajas
      WHERE id = :id`, { ...c, id }, t);
    return id;
  });
  await registrarLog(yo, 'importar_nomina', 'empresas', `Nómina de la empresa #${empresa} (lote ${lote}): ${c.nuevos} nuevos, ${c.vinculados} vinculados, `
    + `${c.actualizados} actualizados, ${c.omitidos} omitidos, ${c.bajas} bajas`, p, { referencia: empresa });
  return { lote, ...c, mensaje: `Lote ${lote}: ${c.nuevos} nuevos, ${c.vinculados} vinculados, ${c.actualizados} actualizados${c.bajas ? `, ${c.bajas} ya no laboran` : ''}${c.omitidos ? ` y ${c.omitidos} omitidos` : ''}.` };
}

/** Deshacer un lote: quita los pacientes que creó (si no tienen nada clínico), devuelve los vinculados a su empresa anterior y reactiva las bajas. */
export async function deshacerLote(yo: number, empresa: number, lote: number, p: Peticion) {
  const l = await uno<{ deshecho_en: unknown }>('SELECT deshecho_en FROM ocupacional.importaciones WHERE id = :lote AND empresa_id = :e', { lote, e: empresa });
  if (!l) throw new HttpError(404, 'Lote no encontrado.', 'no_encontrado');
  if (l.deshecho_en) throw new HttpError(409, 'Ese lote ya se deshizo.', 'deshecho');
  const r = await tx(async (t) => {
    const fil = await sel<{ pid: number; creado: boolean; ant: number | null; usado: boolean }>(`SELECT m.paciente_id::int AS pid, m.paciente_creado AS creado, m.empresa_anterior::int AS ant,
        (EXISTS (SELECT 1 FROM clinico.evaluaciones v WHERE v.paciente_id = m.paciente_id AND v.deleted_at IS NULL)
          OR EXISTS (SELECT 1 FROM agenda.citas c WHERE c.paciente_id = m.paciente_id AND c.deleted_at IS NULL)
          OR EXISTS (SELECT 1 FROM clinico.historias_clinicas h WHERE h.paciente_id = m.paciente_id AND h.deleted_at IS NULL)) AS usado
      FROM ocupacional.empleados m WHERE m.importacion_id = :lote AND m.empresa_id = :e AND m.deleted_at IS NULL`, { lote, e: empresa }, t);
    // Por grupos y no fila por fila (arq-3, N4): los creados sin nada clínico se quitan; los demás vuelven a su empresa anterior
    const quitar = fil.filter((x) => x.creado && !x.usado).map((x) => x.pid), volver = fil.filter((x) => !(x.creado && !x.usado));
    if (quitar.length) {
      await ej('UPDATE clinico.pacientes SET deleted_at = now(), deleted_by = :yo WHERE id = ANY(:q::bigint[]) AND deleted_at IS NULL', { q: quitar, yo }, t);
      await ej('UPDATE ocupacional.empleados SET deleted_at = now() WHERE paciente_id = ANY(:q::bigint[]) AND importacion_id = :lote', { q: quitar, lote }, t);
    }
    if (volver.length) await ej(`UPDATE clinico.pacientes p SET empresa_id = x.ant FROM unnest(:pids::bigint[], :ants::bigint[]) AS x(pid, ant) WHERE p.id = x.pid AND p.empresa_id = :e`,
      { pids: volver.map((x) => x.pid), ants: volver.map((x) => (x.creado ? null : x.ant)), e: empresa }, t);
    const quitados = quitar.length;
    const re = await ej(`UPDATE clinico.pacientes p SET empresa_id = :e, cargo = m.cargo, area = m.area FROM ocupacional.empleados m
      WHERE m.baja_lote = :lote AND m.empresa_id = :e AND m.paciente_id = p.id AND p.empresa_id IS NULL AND p.deleted_at IS NULL`, { lote, e: empresa }, t);
    await ej('UPDATE ocupacional.importaciones SET deshecho_en = now(), deshecho_por = :yo WHERE id = :lote', { lote, yo }, t);
    return { quitados, devueltos: fil.length - quitados, reactivados: re };
  });
  await registrarLog(yo, 'deshacer_nomina', 'empresas', `Lote ${lote} de la empresa #${empresa} deshecho: ${r.quitados} pacientes quitados, `
    + `${r.devueltos} desvinculados, ${r.reactivados} reactivados`, p, { referencia: empresa });
  return { ...r, mensaje: `Lote ${lote} deshecho: ${r.quitados + r.devueltos} desvinculados${r.reactivados ? ` y ${r.reactivados} reactivados` : ''}.` };
}

export const lotesNomina = (empresa: number) => sel<LoteNomina>(`SELECT i.id::int, coalesce(i.archivo, '') AS archivo,
    to_char(i.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
    coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = i.creado_por), '') AS por,
    i.nuevos, i.vinculados, i.actualizados, i.omitidos, i.bajas,
    to_char(i.deshecho_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS deshecho
  FROM ocupacional.importaciones i WHERE i.empresa_id = :e ORDER BY i.creado_en DESC LIMIT 20`, { e: empresa });

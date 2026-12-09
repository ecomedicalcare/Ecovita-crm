import { z } from 'zod';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Cambios a un empleado (empresas-3): editar cargo, área, puesto de riesgo, ingreso y tipo de examen; darle de baja («ya no
 * labora», el paciente no se borra) o volver a darle de alta. Cargo y área viven en la ficha del paciente (el disparador de
 * la migración 088 los copia al empleado).
 */
export const empleadoSchema = z.object({
  cargo: z.string().trim().max(100).default(''), area: z.string().trim().max(100).default(''), puesto_riesgo: z.boolean().default(false),
  fecha_ingreso: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Fecha de ingreso no válida.').default(''), tipo_examen: z.string().trim().max(60).default(''),
});

async function empleado(empresa: number, id: number) {
  const m = await uno<{ pid: number; activo: boolean; nombre: string }>(`SELECT m.paciente_id::int AS pid, m.estado = 'activo' AS activo,
      trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS nombre FROM ocupacional.empleados m JOIN clinico.pacientes p ON p.id = m.paciente_id
     WHERE m.id = :id AND m.empresa_id = :e AND m.deleted_at IS NULL AND p.deleted_at IS NULL`, { id, e: empresa });
  if (!m) throw new HttpError(404, 'Empleado no encontrado.', 'no_encontrado');
  return m;
}

export async function editarEmpleado(yo: number, empresa: number, id: number, d: z.infer<typeof empleadoSchema>, p: Peticion) {
  const m = await empleado(empresa, id);
  await tx(async (t) => {
    if (m.activo) await ej('UPDATE clinico.pacientes SET cargo = :c, area = :a WHERE id = :pid AND empresa_id = :e', { c: d.cargo || null, a: d.area || null, pid: m.pid, e: empresa }, t);
    await ej(`UPDATE ocupacional.empleados SET cargo = :c, area = :a, puesto_riesgo = :r, fecha_ingreso = nullif(:f, '')::date, tipo_examen = nullif(:x, ''),
      actualizado_en = now() WHERE id = :id`, { c: d.cargo || null, a: d.area || null, r: d.puesto_riesgo, f: d.fecha_ingreso, x: d.tipo_examen, id }, t);
  });
  await registrarLog(yo, 'editar_empleado', 'empresas', `Empleado ${m.nombre} de la empresa #${empresa} actualizado`, p, { referencia: empresa });
  return { mensaje: `${m.nombre}: datos guardados.` };
}

export async function bajaEmpleado(yo: number, empresa: number, id: number, alta: boolean, p: Peticion) {
  const m = await empleado(empresa, id);
  await tx(async (t) => {
    if (alta) {
      // Vuelve a esta empresa (si hoy estaba en otra, deja aquella: el disparador la marca de baja)
      await ej(`UPDATE clinico.pacientes p SET empresa_id = :e, cargo = m.cargo, area = m.area FROM ocupacional.empleados m WHERE m.id = :id AND p.id = m.paciente_id`, { e: empresa, id }, t);
      await ej(`UPDATE ocupacional.empleados SET estado = 'activo', fecha_baja = NULL, actualizado_en = now() WHERE id = :id`, { id }, t);
    } else {
      await ej('UPDATE clinico.pacientes SET empresa_id = NULL, cargo = NULL, area = NULL WHERE id = :pid AND empresa_id = :e', { pid: m.pid, e: empresa }, t);
      await ej(`UPDATE ocupacional.empleados SET estado = 'baja', fecha_baja = current_date, actualizado_en = now() WHERE id = :id`, { id }, t);
    }
  });
  await registrarLog(yo, alta ? 'alta_empleado' : 'baja_empleado', 'empresas', `${m.nombre} ${alta ? 'vuelve a' : 'ya no labora en'} la empresa #${empresa}`, p, { referencia: empresa });
  return { mensaje: alta ? `${m.nombre} vuelve a estar activo.` : `${m.nombre} quedó como «ya no labora».` };
}

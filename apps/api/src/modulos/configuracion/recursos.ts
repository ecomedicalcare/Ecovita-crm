import type { RecursoAgenda } from '@ecovita/shared';
import { sel, tx, uno } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigirCfg, type Quien } from './comun';

/**
 * ag-1c parte 2 · salas y equipos (Configuraciones › Mi empresa › Horarios y feriados): la lista que eligen los ítems
 * (Finanzas › Ítems). Se cambia con el permiso de Horarios. Se desactiva en vez de borrar: los ítems y citas lo conservan.
 */
export const listarRecursos = (todos = false) => sel<RecursoAgenda>(`SELECT r.id::int AS id, r.nombre, r.tipo, coalesce(r.notas, '') AS notas, r.activo,
    (SELECT count(*)::int FROM finanzas.items i WHERE i.recurso_id = r.id AND i.deleted_at IS NULL) AS items
  FROM agenda.recursos r WHERE r.deleted_at IS NULL ${todos ? '' : 'AND r.activo'} ORDER BY r.tipo DESC, r.nombre`);

export async function leerRecursos(q: Quien) {
  exigirCfg(q, 'horarios');
  return listarRecursos(true);
}

export async function guardarRecurso(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'horarios');
  const id = Number(i.id) || 0, nombre = String(i.nombre ?? '').trim().slice(0, 80), tipo = i.tipo === 'sala' ? 'sala' : 'equipo';
  if (nombre.length < 2) throw new HttpError(422, 'Escribe el nombre de la sala o el equipo.', 'validacion');
  const v = { id, nombre, tipo, notas: String(i.notas ?? '').trim().slice(0, 300) || null, activo: i.activo !== false, u: q.uid };
  const r = await tx(async (t) => {
    if (await uno('SELECT 1 AS x FROM agenda.recursos WHERE lower(nombre) = lower(:nombre) AND deleted_at IS NULL AND id <> :id', v, t))
      throw new HttpError(409, 'Ya hay una sala o equipo con ese nombre.', 'repetido');
    if (id) {
      if (!(await uno('UPDATE agenda.recursos SET nombre = :nombre, tipo = :tipo, notas = :notas, activo = :activo WHERE id = :id AND deleted_at IS NULL RETURNING id', v, t)))
        throw new HttpError(404, 'Ya no existe.', 'no_encontrado');
      return id;
    }
    return (await uno<{ id: number }>('INSERT INTO agenda.recursos (nombre, tipo, notas, activo, creado_por) VALUES (:nombre, :tipo, :notas, :activo, :u) RETURNING id::int AS id', v, t))!.id;
  });
  await registrarLog(q.uid, 'recurso_agenda', 'configuracion', `${id ? 'Editó' : 'Creó'} ${tipo === 'sala' ? 'la sala' : 'el equipo'} ${nombre}${v.activo ? '' : ' (inactivo)'}`, p, { referencia: r });
  return { id: r, mensaje: id ? 'Guardado.' : `${tipo === 'sala' ? 'Sala' : 'Equipo'} ${nombre} agregado.` };
}

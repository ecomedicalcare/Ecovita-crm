import type { ListaMedicos, ResumenMedicos, VistaMedicos } from '@ecovita/shared';
import { hayColumna, hayTabla, sel, uno } from '../pacientes/filtros';
import { colMedico, mio, permisos, type Quien } from './acceso';
import { fila, nombreDe, selectBase, sqlPacientes, tieneArchivo, vivo } from './comun';

/**
 * Directorio (accion=resumen y accion=listar). Los conteos van agrupados: una consulta por métrica para todos los médicos.
 */
const n = (v: unknown) => Number(v) || 0;

async function porMedico(sql: string): Promise<Map<number, number>> {
  return new Map((await sel<{ mid: number; n: number }>(sql)).map((r) => [Number(r.mid), n(r.n)]));
}

export async function listar(q: Quien, f: { vista: VistaMedicos; q: string; esp: number }): Promise<ListaMedicos> {
  const w: string[] = ['m.deleted_at IS NULL'];
  const r: Record<string, unknown> = {};
  if (f.q) {
    r.q = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    w.push("(sistema.sin_tildes(m.nombre || ' ' || m.apellido) LIKE sistema.sin_tildes(:q) OR m.cedula ILIKE :q OR m.exequatur ILIKE :q OR m.cmd ILIKE :q OR e.nombre ILIKE :q)");
  }
  if (f.esp) (w.push('m.especialidad_id = :esp'), (r.esp = f.esp));
  const filas = await sel<Record<string, unknown>>(`${await selectBase()} WHERE ${w.join(' AND ')} ORDER BY m.activo DESC, m.apellido, m.nombre`, r);
  const cons = await hayTabla('clinico.hc_consultas');
  const vc = cons ? await vivo('clinico.hc_consultas', 'c') : '';
  const [c30, ctot, hoy, pacs] = await Promise.all([
    cons ? porMedico(`SELECT c.medico_id AS mid, COUNT(*) AS n FROM clinico.hc_consultas c WHERE c.medico_id IS NOT NULL${vc} AND c.fecha_consulta >= current_date - 30 GROUP BY c.medico_id`) : new Map(),
    cons ? porMedico(`SELECT c.medico_id AS mid, COUNT(*) AS n FROM clinico.hc_consultas c WHERE c.medico_id IS NOT NULL${vc} GROUP BY c.medico_id`) : new Map(),
    (await hayColumna('agenda.citas', 'medico_id'))
      ? porMedico("SELECT medico_id AS mid, COUNT(*) AS n FROM agenda.citas WHERE deleted_at IS NULL AND fecha::date = current_date AND estado NOT IN ('cancelada','no_show') AND medico_id IS NOT NULL GROUP BY medico_id")
      : new Map(),
    porMedico(`SELECT x.mid, COUNT(DISTINCT x.pid) AS n FROM (${await sqlPacientes()}) x GROUP BY x.mid`),
  ]);
  const yo = (await mio(q.uid))?.id ?? null;
  const editar = permisos(q).editarRol;
  const conteos: Record<VistaMedicos, number> = { activos: 0, sin_firma: 0, inactivos: 0, todos: 0 };
  const rows = filas
    .map((x) => {
      const id = Number(x.id);
      return fila({ ...x, consultas_30: c30.get(id), consultas_total: ctot.get(id), citas_hoy: hoy.get(id), pacientes: pacs.get(id) }, { mioId: yo, editarTodos: editar });
    })
    .filter((m) => {
      const sinDoc = m.activo && (!m.firma || !m.sello);
      conteos.todos++;
      if (m.activo) conteos.activos++;
      else conteos.inactivos++;
      if (sinDoc) conteos.sin_firma++;
      return f.vista === 'todos' || (f.vista === 'activos' && m.activo) || (f.vista === 'inactivos' && !m.activo) || (f.vista === 'sin_firma' && sinDoc);
    });
  return { rows, conteos };
}

export async function resumen(): Promise<ResumenMedicos> {
  const usr = await hayColumna('clinico.medicos', 'usuario_id');
  const k = (await uno<Record<string, unknown>>(
    `SELECT count(*) AS total, count(*) FILTER (WHERE activo) AS activos, count(DISTINCT CASE WHEN activo THEN especialidad_id END) AS esp,
            ${usr ? 'count(*) FILTER (WHERE activo AND usuario_id IS NULL)' : '0'} AS sin_usuario FROM clinico.medicos WHERE deleted_at IS NULL`,
  )) ?? {};
  const docs = await sel<{ f: string | null; s: string | null }>('SELECT firma AS f, sello AS s FROM clinico.medicos WHERE activo AND deleted_at IS NULL');
  const cons = await hayTabla('clinico.hc_consultas');
  const vc = cons ? await vivo('clinico.hc_consultas', 'c') : '';
  const act = cons
    ? await sel<Record<string, unknown>>(
        `SELECT m.id, m.nombre, m.apellido, m.sexo, m.foto, count(c.id) AS n, count(c.id) FILTER (WHERE c.fecha_consulta::date = current_date) AS hoy FROM clinico.medicos m
           LEFT JOIN clinico.hc_consultas c ON c.medico_id = m.id AND c.fecha_consulta >= current_date - 30${vc}
          WHERE m.activo AND m.deleted_at IS NULL GROUP BY m.id ORDER BY n DESC, m.apellido LIMIT 8`,
      )
    : [];
  const hoy = cons ? n((await uno<{ n: number }>(`SELECT COUNT(*) AS n FROM clinico.hc_consultas c WHERE c.fecha_consulta::date = current_date${vc}`))?.n) : 0;
  const citasHoy = (await hayColumna('agenda.citas', 'medico_id'))
    ? n((await uno<{ n: number }>("SELECT COUNT(*) AS n FROM agenda.citas WHERE deleted_at IS NULL AND fecha::date = current_date AND estado NOT IN ('cancelada','no_show') AND medico_id IS NOT NULL"))?.n)
    : 0;
  const borr = async (t: string) =>
    (await colMedico(t, ['estado'])) ? n((await uno<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t} x WHERE x.estado = 'borrador'${await vivo(t, 'x')}`))?.n) : 0;
  const empresas = (await hayTabla('ocupacional.empresas')) && (await hayColumna('clinico.evaluaciones', 'empresa_id'))
    ? await sel<Record<string, unknown>>(
        `SELECT emp.id, emp.nombre, COUNT(DISTINCT CASE WHEN e.estado = 'borrador' THEN e.id END) AS pend FROM ocupacional.empresas emp
           JOIN clinico.evaluaciones e ON e.empresa_id = emp.id${await vivo('clinico.evaluaciones', 'e')}
          ${(await hayColumna('ocupacional.empresas', 'deleted_at')) ? 'WHERE emp.deleted_at IS NULL' : ''} GROUP BY emp.id HAVING count(DISTINCT CASE WHEN e.estado = 'borrador' THEN e.id END) > 0 ORDER BY pend DESC LIMIT 6`,
      )
    : [];
  const dias = cons
    ? await sel<{ f: string; n: number }>(
        `SELECT to_char(d, 'YYYY-MM-DD') AS f, count(c.id) AS n FROM generate_series(current_date - 34, current_date, interval '1 day') d
           LEFT JOIN clinico.hc_consultas c ON c.fecha_consulta::date = d::date${vc} GROUP BY d ORDER BY d`,
      )
    : [];
  const porEsp = (await hayTabla('clinico.especialidades'))
    ? await sel<{ nombre: string | null; n: number }>(
        `SELECT e.nombre, count(*) AS n FROM clinico.medicos m LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id
          WHERE m.activo AND m.deleted_at IS NULL GROUP BY e.nombre ORDER BY n DESC`,
      )
    : [];
  return {
    dias: dias.map((x) => ({ f: x.f, n: n(x.n) })),
    porEspecialidad: porEsp.map((x) => ({ nombre: x.nombre ?? 'Sin especialidad', n: n(x.n) })),
    kpi: {
      total: n(k.total), activos: n(k.activos), especialidades: n(k.esp), sinUsuario: n(k.sin_usuario),
      sinDocumentos: docs.filter((d) => !tieneArchivo(d.f) || !tieneArchivo(d.s)).length, consultasHoy: hoy, citasHoy,
      evaluaciones: await borr('clinico.evaluaciones'), notas: await borr('clinico.notas_evolucion'),
    },
    actividad: act.map((a) => ({ id: n(a.id), nombre: `${String(a.sexo).toUpperCase() === 'F' ? 'Dra.' : 'Dr.'} ${nombreDe(a)}`, n: n(a.n), hoy: n(a.hoy),
      foto: a.foto ? String(a.foto) : null, sexo: a.sexo ? String(a.sexo) : null })),
    empresas: empresas.map((e) => ({ id: n(e.id), nombre: String(e.nombre), pend: n(e.pend) })),
  };
}

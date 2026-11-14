import type { ListaMedicos, ResumenMedicos, VistaMedicos } from '@ecovita/shared';
import { hayColumna, hayTabla, sel, uno } from '../pacientes/filtros';
import { colMedico, mio, permisos, type Quien } from './acceso';
import { fila, nombreDe, selectBase, sqlPacientes, tieneArchivo, vivo } from './comun';

/**
 * Directorio (accion=resumen y accion=listar). Optimizado: el CRM hacía por cada médico una consulta de pacientes y
 * comprobaba archivos uno por uno; aquí los conteos van agrupados (una consulta por métrica para todos).
 */
const n = (v: unknown) => Number(v) || 0;

async function porMedico(sql: string): Promise<Map<number, number>> {
  return new Map((await sel<{ mid: number; n: number }>(sql)).map((r) => [Number(r.mid), n(r.n)]));
}

export async function listar(q: Quien, f: { vista: VistaMedicos; q: string; esp: number }): Promise<ListaMedicos> {
  const w: string[] = ['1=1'];
  const r: Record<string, unknown> = {};
  if (f.q) {
    r.q = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    w.push(`(m.nombre LIKE :q OR m.apellido LIKE :q OR CONCAT(m.nombre,' ',m.apellido) LIKE :q OR m.cedula LIKE :q OR m.exequatur LIKE :q OR m.cmd LIKE :q${(await hayTabla('medicos_especialidades')) ? ' OR e.nombre LIKE :q' : ''})`);
  }
  if (f.esp) (w.push('m.especialidad_id = :esp'), (r.esp = f.esp));
  const filas = await sel<Record<string, unknown>>(`${await selectBase()} WHERE ${w.join(' AND ')} ORDER BY m.activo DESC, m.apellido, m.nombre`, r);
  const cons = await hayTabla('hc_consultas');
  const vc = cons ? await vivo('hc_consultas', 'c') : '';
  const [c30, ctot, hoy, pacs] = await Promise.all([
    cons ? porMedico(`SELECT c.medico_id AS mid, COUNT(*) AS n FROM hc_consultas c WHERE c.medico_id IS NOT NULL${vc} AND c.fecha_consulta >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) GROUP BY c.medico_id`) : new Map(),
    cons ? porMedico(`SELECT c.medico_id AS mid, COUNT(*) AS n FROM hc_consultas c WHERE c.medico_id IS NOT NULL${vc} GROUP BY c.medico_id`) : new Map(),
    (await hayColumna('citas', 'medico_id'))
      ? porMedico("SELECT medico_id AS mid, COUNT(*) AS n FROM citas WHERE DATE(fecha) = CURDATE() AND estado NOT IN ('cancelada','no_show') AND medico_id IS NOT NULL GROUP BY medico_id")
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
  const usr = await hayColumna('medicos', 'admin_user_id');
  const k = (await uno<Record<string, unknown>>(
    `SELECT COUNT(*) AS total, SUM(activo = 1) AS activos, COUNT(DISTINCT CASE WHEN activo = 1 THEN especialidad_id END) AS esp,
            ${usr ? 'SUM(activo = 1 AND admin_user_id IS NULL)' : '0'} AS sin_usuario FROM medicos`,
  )) ?? {};
  const docs = await sel<{ f: string | null; s: string | null }>('SELECT firma_path AS f, sello_path AS s FROM medicos WHERE activo = 1');
  const cons = await hayTabla('hc_consultas');
  const vc = cons ? await vivo('hc_consultas', 'c') : '';
  const act = cons
    ? await sel<Record<string, unknown>>(
        `SELECT m.id, m.nombre, m.apellido, m.sexo, COUNT(c.id) AS n, SUM(DATE(c.fecha_consulta) = CURDATE()) AS hoy FROM medicos m
           LEFT JOIN hc_consultas c ON c.medico_id = m.id AND c.fecha_consulta >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)${vc}
          WHERE m.activo = 1 GROUP BY m.id ORDER BY n DESC, m.apellido LIMIT 8`,
      )
    : [];
  const hoy = cons ? n((await uno<{ n: number }>(`SELECT COUNT(*) AS n FROM hc_consultas c WHERE DATE(c.fecha_consulta) = CURDATE()${vc}`))?.n) : 0;
  const citasHoy = (await hayColumna('citas', 'medico_id'))
    ? n((await uno<{ n: number }>("SELECT COUNT(*) AS n FROM citas WHERE DATE(fecha) = CURDATE() AND estado NOT IN ('cancelada','no_show') AND medico_id IS NOT NULL"))?.n)
    : 0;
  const borr = async (t: string) =>
    (await colMedico(t, ['estado'])) ? n((await uno<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t} x WHERE x.estado = 'borrador'${await vivo(t, 'x')}`))?.n) : 0;
  const empresas = (await hayTabla('empresas')) && (await hayColumna('evaluaciones_medicas', 'empresa_id'))
    ? await sel<Record<string, unknown>>(
        `SELECT emp.id, emp.nombre, COUNT(DISTINCT CASE WHEN e.estado = 'borrador' THEN e.id END) AS pend FROM empresas emp
           JOIN evaluaciones_medicas e ON e.empresa_id = emp.id${await vivo('evaluaciones_medicas', 'e')}
          ${(await hayColumna('empresas', 'deleted_at')) ? 'WHERE emp.deleted_at IS NULL' : ''} GROUP BY emp.id HAVING pend > 0 ORDER BY pend DESC LIMIT 6`,
      )
    : [];
  return {
    kpi: {
      total: n(k.total), activos: n(k.activos), especialidades: n(k.esp), sinUsuario: n(k.sin_usuario),
      sinDocumentos: docs.filter((d) => !tieneArchivo(d.f) || !tieneArchivo(d.s)).length, consultasHoy: hoy, citasHoy,
      evaluaciones: await borr('evaluaciones_medicas'), notas: await borr('notas_evolucion'),
    },
    actividad: act.map((a) => ({ id: n(a.id), nombre: `${String(a.sexo).toUpperCase() === 'F' ? 'Dra.' : 'Dr.'} ${nombreDe(a)}`, n: n(a.n), hoy: n(a.hoy) })),
    empresas: empresas.map((e) => ({ id: n(e.id), nombre: String(e.nombre), pend: n(e.pend) })),
  };
}

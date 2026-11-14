import type { Especialidad, Medico, OpcionesMedicos, StatsMedico, UsuarioVinculable } from '@ecovita/shared';
import { hayColumna, hayTabla, sel, uno } from '../pacientes/filtros';
import { autoperfil, colMedico, exigirVer, mio, permisos, type Quien } from './acceso';
import { fila, nombreDe, nulo, selectBase, sqlPacientes, txt, vivo } from './comun';

/** Ficha de un médico (get_medico + md_stats), opciones de la pantalla y usuarios para vincular. */
const n = (v: unknown) => Number(v) || 0;
const cuenta = async (sql: string, r: Record<string, unknown>) => n((await uno<{ n: number }>(sql, r))?.n);
const hhmm = (v: unknown) => txt(v).slice(0, 5);

export async function stats(id: number): Promise<StatsMedico> {
  const s: StatsMedico = { consultas: 0, consultas30: 0, pacientes: 0, borradores: 0, citasHoy: 0, citasPend: 0, certificados: 0, historias: 0, evaluacionesPend: 0, notasPend: 0, controles: 0 };
  const r = { id };
  if (await hayTabla('hc_consultas')) {
    const v = await vivo('hc_consultas', 'c');
    const est = (await hayColumna('hc_consultas', 'estado')) ? " AND c.estado = 'cerrada'" : '';
    s.consultas = await cuenta(`SELECT COUNT(*) AS n FROM hc_consultas c WHERE c.medico_id = :id${v}${est}`, r);
    s.consultas30 = await cuenta(`SELECT COUNT(*) AS n FROM hc_consultas c WHERE c.medico_id = :id${v}${est} AND c.fecha_consulta >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`, r);
    if (est) s.borradores = await cuenta(`SELECT COUNT(*) AS n FROM hc_consultas c WHERE c.medico_id = :id${v} AND c.estado = 'borrador'`, r);
    if (await hayColumna('hc_consultas', 'proximo_control'))
      s.controles = await cuenta(
        `SELECT COUNT(*) AS n FROM hc_consultas c WHERE c.medico_id = :id${v} AND c.proximo_control BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 14 DAY)
            AND NOT EXISTS (SELECT 1 FROM hc_consultas c2 WHERE c2.historia_clinica_id = c.historia_clinica_id AND c2.fecha_consulta > c.fecha_consulta${v.replace(/c\./g, 'c2.')})`, r);
  }
  s.pacientes = await cuenta(`SELECT COUNT(DISTINCT x.pid) AS n FROM (${await sqlPacientes()}) x WHERE x.mid = :id`, r);
  if (await hayColumna('citas', 'medico_id')) {
    s.citasHoy = await cuenta("SELECT COUNT(*) AS n FROM citas WHERE medico_id = :id AND DATE(fecha) = CURDATE() AND estado NOT IN ('cancelada','no_show')", r);
    s.citasPend = await cuenta("SELECT COUNT(*) AS n FROM citas WHERE medico_id = :id AND fecha >= NOW() AND estado IN ('pendiente','confirmada')", r);
  }
  const cc = await colMedico('certificados_medicos', ['medico_ref_id', 'medico_id']);
  if (cc) s.certificados = await cuenta(`SELECT COUNT(*) AS n FROM certificados_medicos WHERE ${cc} = :id`, r);
  if (await hayColumna('historia_clinica', 'medico_ref_id')) s.historias = await cuenta('SELECT COUNT(*) AS n FROM historia_clinica WHERE medico_ref_id = :id', r);
  for (const [t, k] of [['evaluaciones_medicas', 'evaluacionesPend'], ['notas_evolucion', 'notasPend']] as const) {
    const c = await colMedico(t, ['medico_firma_id', 'medico_id']);
    if (c && (await hayColumna(t, 'estado'))) s[k] = await cuenta(`SELECT COUNT(*) AS n FROM ${t} x WHERE x.${c} = :id AND x.estado = 'borrador'${await vivo(t, 'x')}`, r);
  }
  return s;
}

export async function horarios(id: number) {
  if (!(await hayTabla('medicos_horarios'))) return [];
  return (await sel<Record<string, unknown>>('SELECT dia_semana, hora_inicio, hora_fin FROM medicos_horarios WHERE medico_id = :id AND activo = 1 ORDER BY dia_semana, hora_inicio', { id }))
    .map((h) => ({ dia: n(h.dia_semana), inicio: hhmm(h.hora_inicio), fin: hhmm(h.hora_fin) }));
}

export async function medico(q: Quien, id: number): Promise<Medico | null> {
  await exigirVer(q, id);
  const r = await uno<Record<string, unknown>>(`${await selectBase()} WHERE m.id = :id`, { id });
  if (!r) return null;
  const yo = (await mio(q.uid))?.id ?? null;
  const s = await stats(id);
  const fn = txt(r.fecha_nacimiento instanceof Date ? r.fecha_nacimiento.toISOString() : r.fecha_nacimiento).slice(0, 10);
  return {
    ...fila({ ...r, consultas_30: s.consultas30, consultas_total: s.consultas, pacientes: s.pacientes, citas_hoy: s.citasHoy }, { mioId: yo, editarTodos: permisos(q).editarRol }),
    fechaNacimiento: /^\d{4}-\d{2}-\d{2}$/.test(fn) && !fn.startsWith('0000') ? fn : null,
    telefonoAlt: nulo(r.telefono_alt),
    direccion: nulo(r.direccion),
    notas: nulo(r.notas),
    firmaPath: nulo(r.firma_path),
    selloPath: nulo(r.sello_path),
    selloForma: txt(r.sello_forma) === 'rectangular' ? 'rectangular' : 'circular',
    usuarioEmail: nulo(r.usuario_email),
    usuarioRol: nulo(r.usuario_rol),
    horarios: await horarios(id),
    creado: r.created_at instanceof Date ? r.created_at.toISOString() : nulo(r.created_at),
    stats: s,
  };
}

export async function especialidades(todas = false): Promise<Especialidad[]> {
  if (!(await hayTabla('medicos_especialidades'))) return [];
  const filas = await sel<Record<string, unknown>>(
    `SELECT e.*, (SELECT COUNT(*) FROM medicos m WHERE m.especialidad_id = e.id AND m.activo = 1) AS medicos_n,
            (SELECT COUNT(*) FROM medicos m WHERE m.especialidad_id = e.id) AS medicos_total
       FROM medicos_especialidades e ${todas ? '' : 'WHERE e.activo = 1'} ORDER BY e.orden, e.nombre`,
  );
  return filas.map((e) => ({ id: n(e.id), nombre: txt(e.nombre), icono: txt(e.icono) || 'stethoscope', orden: n(e.orden), activo: n(e.activo) === 1, medicos: n(e.medicos_n), total: n(e.medicos_total) }));
}

export async function opciones(q: Quien): Promise<OpcionesMedicos> {
  const m = await mio(q.uid);
  return {
    perm: permisos(q),
    mio: m ? { id: m.id, nombre: `${String(m.sexo).toUpperCase() === 'F' ? 'Dra.' : 'Dr.'} ${nombreDe(m)}`, activo: Number(m.activo) === 1 } : null,
    autoperfil: await autoperfil(q),
    especialidades: await especialidades(permisos(q).especialidades),
  };
}

/** Usuarios activos sin médico (más el del médico actual) para vincular: solo el superadmin (accion=usuarios). */
export async function vinculables(actual: number): Promise<UsuarioVinculable[]> {
  if (!(await hayColumna('medicos', 'admin_user_id'))) return [];
  return (await sel<Record<string, unknown>>(
    `SELECT au.id, au.nombre_completo, au.email, au.rol FROM admin_users au
      WHERE au.is_active = 1 AND NOT EXISTS (SELECT 1 FROM medicos m WHERE m.admin_user_id = au.id AND m.id <> :actual) ORDER BY au.nombre_completo`, { actual },
  )).map((u) => ({ id: n(u.id), nombre: txt(u.nombre_completo), email: txt(u.email), rol: txt(u.rol) }));
}

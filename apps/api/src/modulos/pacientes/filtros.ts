import { QueryTypes } from 'sequelize';
import type { FiltrosPacientes } from '@ecovita/shared';
import { sequelize } from '@/lib/db';

/**
 * Piezas SQL de la lista = pmCompletitudSql, pmCondChip, pmWhere, pmFrom y pmOrder de pacientes_helpers.php. Los valores
 * van siempre como parámetros (:nombre); las tablas opcionales (facturas, PACS…) solo se usan si existen.
 */
const tablas = new Map<string, boolean>();
export async function hayTabla(t: string): Promise<boolean> {
  if (tablas.has(t)) return tablas.get(t)!;
  const f = await sequelize()
    .query('SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = :t LIMIT 1', { type: QueryTypes.SELECT, replacements: { t } })
    .catch(() => []);
  tablas.set(t, f.length > 0);
  return f.length > 0;
}
const columnas = new Map<string, boolean>();
export async function hayColumna(t: string, c: string): Promise<boolean> {
  const k = `${t}.${c}`;
  if (columnas.has(k)) return columnas.get(k)!;
  const f = await sequelize()
    .query('SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = :t AND column_name = :c LIMIT 1', {
      type: QueryTypes.SELECT, replacements: { t, c },
    })
    .catch(() => []);
  columnas.set(k, f.length > 0);
  return f.length > 0;
}

export const COMPLETITUD = `(IF(COALESCE(p.cedula,'')<>'' OR COALESCE(p.pasaporte,'')<>'',20,0)
  +IF(p.fecha_nacimiento IS NOT NULL AND p.fecha_nacimiento<>'0000-00-00',15,0)
  +IF(COALESCE(p.telefono,'')<>'',15,0)+IF(COALESCE(p.email,'')<>'',10,0)+IF(COALESCE(p.direccion,'')<>'',10,0)+IF(hc.id IS NOT NULL,30,0))`;

/** La HC se une por una tabla derivada: aunque hubiera duplicados, una fila por paciente. */
export const FROM = `FROM pacientes p LEFT JOIN (SELECT paciente_id, MIN(id) AS id, MIN(numero_expediente) AS numero_expediente,
  MIN(seguro_medico) AS seguro_medico, MIN(tipo_sangre) AS tipo_sangre, MIN(numero_poliza) AS numero_poliza
  FROM historia_clinica GROUP BY paciente_id) hc ON hc.paciente_id = p.id`;

/** Condición de cada filtro inteligente (si falta la tabla, nadie cumple). */
export async function condChip(chip: string): Promise<string> {
  switch (chip) {
    case 'nuevos': return 'p.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)';
    case 'sin_hc': return 'hc.id IS NULL';
    case 'con_hc': return 'hc.id IS NOT NULL';
    case 'incompletos': return `${COMPLETITUD} < 70`;
    case 'saldo': return (await hayTabla('facturas')) ? "EXISTS(SELECT 1 FROM facturas f WHERE f.paciente_id = p.id AND f.estado IN ('emitida','parcial') AND f.saldo > 0)" : '0=1';
    case 'estudio': return (await hayTabla('pacs_estudios')) ? "EXISTS(SELECT 1 FROM pacs_estudios x WHERE x.paciente_id = p.id AND x.estado IN ('solicitado','en_proceso') AND x.deleted_at IS NULL)" : '0=1';
    case 'cert': return (await hayTabla('certificados_medicos'))
      ? "EXISTS(SELECT 1 FROM certificados_medicos c WHERE c.paciente_id = p.id AND c.estado = 'activo' AND (c.fecha_vencimiento IS NULL OR c.fecha_vencimiento >= CURDATE()))" : '0=1';
    case 'receta': return (await hayTabla('recetas_medicas'))
      ? "EXISTS(SELECT 1 FROM recetas_medicas r WHERE r.paciente_id = p.id AND r.estado = 'activa' AND r.fecha_vencimiento >= CURDATE())" : '0=1';
    default: return '';
  }
}

const EDAD = 'TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE())';
const SIN_FECHA = "(p.fecha_nacimiento IS NULL OR p.fecha_nacimiento = '0000-00-00')";
const RANGOS: Record<string, string> = {
  '0-12': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 0 AND 12)`, '13-17': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 13 AND 17)`,
  '18-29': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 18 AND 29)`, '30-44': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 30 AND 44)`,
  '45-59': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 45 AND 59)`, '60+': `(NOT ${SIN_FECHA} AND ${EDAD} >= 60)`, nd: SIN_FECHA,
};

/** WHERE completo (siempre activos) y sus parámetros. `sinChip` = para contar cada chip con los demás filtros. */
export async function where(f: FiltrosPacientes, sinChip = false): Promise<{ sql: string; r: Record<string, unknown> }> {
  const w = ['p.activo = 1'];
  const r: Record<string, unknown> = {};
  f.q.split(/\s+/).filter(Boolean).forEach((tok, i) => {
    r[`q${i}`] = `%${tok.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    w.push(`(p.nombre LIKE :q${i} OR p.apellido LIKE :q${i} OR CONCAT(p.nombre,' ',p.apellido) LIKE :q${i} OR p.cedula LIKE :q${i} OR p.pasaporte LIKE :q${i}
      OR p.telefono LIKE :q${i} OR p.telefono2 LIKE :q${i} OR p.email LIKE :q${i} OR p.codigo LIKE :q${i} OR hc.numero_expediente LIKE :q${i})`);
  });
  if (!sinChip && f.chip) w.push(await condChip(f.chip));
  if (f.sexo) (w.push('p.sexo = :sexo'), (r.sexo = f.sexo));
  if (f.edad && RANGOS[f.edad]) w.push(RANGOS[f.edad]!);
  if (f.seguro === '__none') w.push("(hc.id IS NULL OR COALESCE(TRIM(hc.seguro_medico),'') = '')");
  else if (f.seguro) (w.push('hc.seguro_medico = :seguro'), (r.seguro = f.seguro));
  if (f.empresa > 0) (w.push('p.empresa_id = :empresa'), (r.empresa = f.empresa));
  if (f.desde) (w.push('p.created_at >= :desde'), (r.desde = `${f.desde} 00:00:00`));
  if (f.hasta) (w.push('p.created_at <= :hasta'), (r.hasta = `${f.hasta} 23:59:59`));
  return { sql: `WHERE ${w.join(' AND ')}`, r };
}

export function orden(o: string): string {
  switch (o) {
    case 'antiguos': return 'p.created_at ASC, p.id ASC';
    case 'apellido': return 'p.apellido ASC, p.nombre ASC';
    case 'edad_asc': return '(p.fecha_nacimiento IS NULL) ASC, p.fecha_nacimiento DESC, p.apellido ASC';
    case 'edad_desc': return '(p.fecha_nacimiento IS NULL) ASC, p.fecha_nacimiento ASC, p.apellido ASC';
    case 'completitud_asc': return `${COMPLETITUD} ASC, p.apellido ASC`;
    default: return 'p.created_at DESC, p.id DESC';
  }
}

/** Qué datos faltan en el expediente (pmFaltan), en el mismo orden y con su peso. */
export function faltan(r: { cedula?: string | null; pasaporte?: string | null; fecha_nacimiento?: unknown; telefono?: string | null; email?: string | null; direccion?: string | null; hc_id?: unknown }) {
  const f: { k: string; txt: string; peso: number }[] = [];
  if (!r.cedula && !r.pasaporte) f.push({ k: 'documento', txt: 'Cédula o pasaporte', peso: 20 });
  if (!r.fecha_nacimiento || String(r.fecha_nacimiento).startsWith('0000')) f.push({ k: 'nacimiento', txt: 'Fecha de nacimiento', peso: 15 });
  if (!r.telefono) f.push({ k: 'telefono', txt: 'Teléfono', peso: 15 });
  if (!r.email) f.push({ k: 'email', txt: 'Correo electrónico', peso: 10 });
  if (!r.direccion) f.push({ k: 'direccion', txt: 'Dirección', peso: 10 });
  if (!r.hc_id) f.push({ k: 'hc', txt: 'Historia clínica', peso: 30 });
  return f;
}

export const sel = <T extends object>(sql: string, r: Record<string, unknown> = {}) =>
  sequelize().query<T>(sql, { type: QueryTypes.SELECT, replacements: r }).catch((e: Error) => {
    console.error('[pacientes]', e.message);
    return [] as T[];
  });
export const uno = async <T extends object>(sql: string, r: Record<string, unknown> = {}) => (await sel<T>(sql, r))[0];

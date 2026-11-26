import type { FiltrosPacientes } from '@ecovita/shared';
import { sel as pgSel } from '@/lib/pg';

/**
 * Piezas SQL de la lista = pmCompletitudSql, pmCondChip, pmWhere, pmFrom y pmOrder de pacientes_helpers.php, sobre
 * PostgreSQL (clinico.pacientes, clinico.historias_clinicas…). Los valores van siempre como parámetros (:nombre).
 * Los pacientes en la papelera (deleted_at) nunca salen en la lista.
 */
const si = (cond: string, n: number) => `(CASE WHEN ${cond} THEN ${n} ELSE 0 END)`;
export const COMPLETITUD = `(${si("coalesce(p.cedula,'')<>'' OR coalesce(p.pasaporte,'')<>''", 20)}+${si('p.fecha_nacimiento IS NOT NULL', 15)}
  +${si("coalesce(p.telefono,'')<>''", 15)}+${si("coalesce(p.email,'')<>''", 10)}+${si("coalesce(p.direccion,'')<>''", 10)}+${si('hc.id IS NOT NULL', 30)})`;

/** La HC se une por una tabla derivada: aunque hubiera duplicados, una fila por paciente. */
export const FROM = `FROM clinico.pacientes p LEFT JOIN (SELECT paciente_id, min(id) AS id, min(numero_expediente) AS numero_expediente,
  min(seguro_medico) AS seguro_medico, min(tipo_sangre) AS tipo_sangre, min(numero_poliza) AS numero_poliza
  FROM clinico.historias_clinicas WHERE deleted_at IS NULL GROUP BY paciente_id) hc ON hc.paciente_id = p.id`;

/** Condición de cada filtro inteligente (si falta la tabla, nadie cumple). */
export function condChip(chip: string): string {
  switch (chip) {
    case 'nuevos': return "p.creado_en >= now() - interval '30 days'";
    case 'sin_hc': return 'hc.id IS NULL';
    case 'con_hc': return 'hc.id IS NOT NULL';
    case 'incompletos': return `${COMPLETITUD} < 70`;
    case 'saldo': return "EXISTS(SELECT 1 FROM ventas.documentos f WHERE f.paciente_id = p.id AND f.tipo = 'factura' AND f.estado IN ('emitida','parcial') AND f.total > f.pagado AND f.deleted_at IS NULL)";
    case 'estudio': return "EXISTS(SELECT 1 FROM pacs.estudios x WHERE x.paciente_id = p.id AND x.estado IN ('solicitado','en_proceso') AND x.deleted_at IS NULL)";
    case 'cert': return "EXISTS(SELECT 1 FROM documentos.certificados c WHERE c.paciente_id = p.id AND c.estado = 'activo' AND c.deleted_at IS NULL AND (c.fecha_vencimiento IS NULL OR c.fecha_vencimiento >= current_date))";
    case 'receta': return "EXISTS(SELECT 1 FROM documentos.recetas r WHERE r.paciente_id = p.id AND r.estado = 'activa' AND r.deleted_at IS NULL AND r.fecha_vencimiento >= current_date)";
    default: return '';
  }
}

const EDAD = 'extract(year FROM age(current_date, p.fecha_nacimiento))';
const SIN_FECHA = '(p.fecha_nacimiento IS NULL)';
const RANGOS: Record<string, string> = {
  '0-12': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 0 AND 12)`, '13-17': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 13 AND 17)`,
  '18-29': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 18 AND 29)`, '30-44': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 30 AND 44)`,
  '45-59': `(NOT ${SIN_FECHA} AND ${EDAD} BETWEEN 45 AND 59)`, '60+': `(NOT ${SIN_FECHA} AND ${EDAD} >= 60)`, nd: SIN_FECHA,
};

/** WHERE completo (siempre activos) y sus parámetros. `sinChip` = para contar cada chip con los demás filtros. */
export async function where(f: FiltrosPacientes, sinChip = false): Promise<{ sql: string; r: Record<string, unknown> }> {
  const w = ['p.activo', 'p.deleted_at IS NULL'];
  const r: Record<string, unknown> = {};
  f.q.split(/\s+/).filter(Boolean).forEach((tok, i) => {
    // Sin distinguir mayúsculas ni tildes (como el COLLATE del MySQL)
    r[`q${i}`] = `%${tok.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    w.push(`(sistema.sin_tildes(p.nombre || ' ' || p.apellido) LIKE sistema.sin_tildes(:q${i}) OR p.cedula ILIKE :q${i} OR p.pasaporte ILIKE :q${i}
      OR p.telefono ILIKE :q${i} OR p.telefono2 ILIKE :q${i} OR p.email ILIKE :q${i} OR p.codigo ILIKE :q${i} OR hc.numero_expediente ILIKE :q${i})`);
  });
  if (!sinChip && f.chip) w.push(condChip(f.chip) || 'true');
  if (f.sexo) (w.push('p.sexo = :sexo'), (r.sexo = f.sexo));
  if (f.edad && RANGOS[f.edad]) w.push(RANGOS[f.edad]!);
  if (f.seguro === '__none') w.push("(hc.id IS NULL OR coalesce(trim(hc.seguro_medico),'') = '')");
  else if (f.seguro) (w.push('hc.seguro_medico = :seguro'), (r.seguro = f.seguro));
  if (f.empresa > 0) (w.push('p.empresa_id = :empresa'), (r.empresa = f.empresa));
  if (f.desde) (w.push('p.creado_en >= :desde::date'), (r.desde = f.desde));
  if (f.hasta) (w.push('p.creado_en < :hasta::date + 1'), (r.hasta = f.hasta));
  return { sql: `WHERE ${w.join(' AND ')}`, r };
}

export function orden(o: string): string {
  switch (o) {
    case 'antiguos': return 'p.creado_en ASC, p.id ASC';
    case 'apellido': return 'p.apellido ASC, p.nombre ASC';
    case 'edad_asc': return 'p.fecha_nacimiento DESC NULLS LAST, p.apellido ASC';
    case 'edad_desc': return 'p.fecha_nacimiento ASC NULLS LAST, p.apellido ASC';
    case 'completitud_asc': return `${COMPLETITUD} ASC, p.apellido ASC`;
    default: return 'p.creado_en DESC, p.id DESC';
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

/** Auditoría etapa 1 #1: un error de la base ya no se vuelve «lista vacía» (escondía fallos y permitía duplicados): sube
 * a `responderError`, que lo registra y responde 500. */
export const sel = <T extends object>(sql: string, r: Record<string, unknown> = {}) => pgSel<T & Record<string, unknown>>(sql, r) as Promise<T[]>;
export const uno = async <T extends object>(sql: string, r: Record<string, unknown> = {}) => (await sel<T>(sql, r))[0];

/** En PostgreSQL todas las tablas y columnas existen (las conserva el esquema); se mantiene para las llamadas viejas. */
export const hayTabla = async (_t: string) => true;
export const hayColumna = async (_t: string, _c: string) => true;

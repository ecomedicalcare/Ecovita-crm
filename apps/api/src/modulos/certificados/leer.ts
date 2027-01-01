import { esDeConsulta, type CertFila, type OpcionesCert, type PaginaCert, type PulsoCert } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { fin13Activo } from '../clinico/ordenes';
import { firmables } from '../medicos/autorizados';
import { listarIdiomas } from './idiomas';
import { DESDE, DIAS_POR_VENCER, DIAS_REST, EDAD, EFECTIVO, JOIN_MED, SQL_MED, filtros, fmtCedula, idioma, puede, titulo, type Quien } from './comun';
import { ponerCobro } from '../clinico/cobroListas';
import { buscarPaciente } from '../pacientes/buscar';

/** Lecturas de la lista de Certificados (modo lista, pulso y datos del formulario). */
const POR = 15;
const n = async (sql: string, p: Record<string, unknown> = {}) => Number((await uno<{ n: number }>(sql, p))?.n ?? 0);

export async function lista(f: Record<string, string | null>): Promise<PaginaCert> {
  const { where, p } = filtros(f, true);
  const total = await n(`SELECT count(*)::int AS n ${DESDE} WHERE ${where}`, p);
  const pages = Math.max(1, Math.ceil(total / POR)), page = Math.min(pages, Math.max(1, Number(f.page) || 1)), off = (page - 1) * POR;
  const rows = await sel<Record<string, unknown>>(`SELECT c.id::int, c.paciente_id::int, c.numero_certificado, c.tipo_certificado, c.estado, ${EFECTIVO} AS efectivo,
      c.idioma_certificado, c.empresa_id::int, c.fecha_emision::text, coalesce(c.apto, true) AS apto, c.qr_token, c.fecha_vencimiento::text, c.dias_vigencia, ${DIAS_REST} AS dr,
      p.nombre AS pn, p.apellido AS pa, p.sexo AS ps, p.cedula AS pc, p.pasaporte AS pp, p.foto AS pf, c.destino_pais, coalesce(c.apostillar, false) AS apostillar, c.apostilla_ruta IS NOT NULL AS apostillado, ${EDAD('p.fecha_nacimiento')} AS edad, ${SQL_MED}
    ${DESDE} ${JOIN_MED} WHERE ${where} ORDER BY c.fecha_emision DESC NULLS LAST, c.id DESC LIMIT ${POR} OFFSET ${off}`, p);
  const items = rows.map((r): CertFila => {
    const dr = r.dr == null ? null : Number(r.dr);
    return { id: Number(r.id), numero: String(r.numero_certificado ?? ''), tipo: r.tipo_certificado as CertFila['tipo'], estado: String(r.estado ?? 'activo'),
      efectivo: r.efectivo as CertFila['efectivo'], idioma: idioma(r.idioma_certificado), empresa_id: r.empresa_id == null ? null : Number(r.empresa_id),
      fecha_emision: String(r.fecha_emision ?? ''), apto: !!r.apto, qr_token: String(r.qr_token ?? ''), fecha_vencimiento: (r.fecha_vencimiento as string) ?? null,
      dias_vigencia: r.dias_vigencia == null ? null : Number(r.dias_vigencia), dias_restantes: dr,
      paciente: { id: Number(r.paciente_id), nombre: String(r.pn ?? ''), apellido: String(r.pa ?? ''), sexo: (r.ps as string) ?? null,
        documento: r.pc ? fmtCedula(r.pc) : String(r.pp ?? ''), edad: r.edad == null ? null : Number(r.edad), foto: (r.pf as string) || null },
      medico: `${titulo(r.msexo)} ${r.medico}`, renovable: !esDeConsulta(r.tipo_certificado) && r.estado === 'activo' && dr !== null && dr <= DIAS_POR_VENCER,
      destino: (r.destino_pais as string) || null, apostillar: !!r.apostillar, apostillado: !!r.apostillado };
  });
  await ponerCobro(items, 'certificado'); // fin-13g
  const w2 = filtros(f, false);
  const t = await uno<Record<string, number>>(`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE c.estado = 'activo' AND (c.fecha_vencimiento IS NULL OR c.fecha_vencimiento >= current_date))::int AS activo,
      count(*) FILTER (WHERE c.estado = 'activo' AND c.fecha_vencimiento BETWEEN current_date AND current_date + ${DIAS_POR_VENCER})::int AS por_vencer,
      count(*) FILTER (WHERE c.estado = 'vencido' OR (c.estado = 'activo' AND c.fecha_vencimiento < current_date))::int AS vencido,
      count(*) FILTER (WHERE c.estado = 'anulado')::int AS anulado, count(*) FILTER (WHERE c.estado = 'borrador')::int AS borrador ${DESDE} WHERE ${w2.where}`, w2.p);
  return { items, total, page, pages, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR), tabs: { todos: t?.total ?? 0, activo: t?.activo ?? 0, por_vencer: t?.por_vencer ?? 0, vencido: t?.vencido ?? 0, anulado: t?.anulado ?? 0, borrador: t?.borrador ?? 0 } };
}

export async function pulso(): Promise<PulsoCert> {
  const B = 'FROM documentos.certificados c WHERE c.deleted_at IS NULL';
  const v = await uno<Record<string, number>>(`SELECT
      count(*) FILTER (WHERE c.estado = 'activo' AND (c.fecha_vencimiento IS NULL OR c.fecha_vencimiento > current_date + ${DIAS_POR_VENCER}))::int AS vigente,
      count(*) FILTER (WHERE c.estado = 'activo' AND c.fecha_vencimiento BETWEEN current_date AND current_date + ${DIAS_POR_VENCER})::int AS por_vencer,
      count(*) FILTER (WHERE c.estado = 'vencido' OR (c.estado = 'activo' AND c.fecha_vencimiento < current_date))::int AS vencido,
      count(*) FILTER (WHERE c.estado = 'anulado')::int AS anulado ${B}`);
  const por_tipo: Record<string, number> = {};
  for (const r of await sel<{ t: string; n: number }>(`SELECT c.tipo_certificado AS t, count(*)::int AS n ${B} AND c.fecha_emision >= current_date - 90 GROUP BY 1 ORDER BY n DESC`)) por_tipo[r.t] = r.n;
  const ap = await uno<Record<string, number>>(`SELECT count(*) FILTER (WHERE c.apostillar)::int AS pedidas,
      count(*) FILTER (WHERE c.apostillar AND c.apostilla_ruta IS NULL AND c.estado <> 'anulado')::int AS pendientes,
      count(*) FILTER (WHERE c.apostilla_ruta IS NOT NULL)::int AS apostillados,
      count(*) FILTER (WHERE c.apostillar AND c.fecha_emision >= date_trunc('month', current_date))::int AS mes ${B}`);
  const destinos = await sel<{ pais: string; n: number }>(`SELECT c.destino_pais AS pais, count(*)::int AS n ${B} AND coalesce(c.destino_pais, '') <> ''
      AND c.fecha_emision >= date_trunc('month', current_date) GROUP BY 1 ORDER BY n DESC, 1 LIMIT 5`);
  return {
    apostilla: { pedidas: ap?.pedidas ?? 0, pendientes: ap?.pendientes ?? 0, apostillados: ap?.apostillados ?? 0, mes: ap?.mes ?? 0 }, destinos,
    total: await n(`SELECT count(*)::int AS n ${B}`), mes: await n(`SELECT count(*)::int AS n ${B} AND c.fecha_emision >= date_trunc('month', current_date)`),
    mes_ant: await n(`SELECT count(*)::int AS n ${B} AND c.fecha_emision >= date_trunc('month', current_date) - interval '1 month' AND c.fecha_emision < date_trunc('month', current_date)`),
    hoy: await n(`SELECT count(*)::int AS n ${B} AND c.fecha_emision::date = current_date`), ult30: await n(`SELECT count(*)::int AS n ${B} AND c.creado_en >= now() - interval '30 days'`),
    vig: { vigente: v?.vigente ?? 0, por_vencer: v?.por_vencer ?? 0, vencido: v?.vencido ?? 0, anulado: v?.anulado ?? 0 }, por_tipo,
  };
}

export const SQL_MEDICO = `m.id::int, m.nombre, coalesce(m.apellido, '') AS apellido, coalesce(m.sexo, 'M') AS sexo, coalesce(e.nombre, '') AS especialidad,
  coalesce(m.subespecialidad, '') AS subespecialidad, coalesce(m.exequatur, '') AS exequatur, coalesce(m.cmd, '') AS cmd, coalesce(m.cedula, '') AS cedula`;
export const DESDE_MED = `FROM clinico.medicos m LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id`;

export async function opciones(q: Quien): Promise<OpcionesCert> {
  const idiomas = await listarIdiomas();
  const plantillas: OpcionesCert['plantillas'] = Object.fromEntries(idiomas.map((x) => [x.codigo, {}]));
  for (const r of await sel<{ t: string; i: string; c: string }>(`SELECT tipo_certificado AS t, coalesce(idioma, 'es') AS i, contenido_base AS c FROM documentos.certificado_plantillas
      WHERE coalesce(activo, true) AND deleted_at IS NULL ORDER BY id DESC`)) {
    const i = idioma(r.i), d = plantillas[i];
    if (d && !(r.t in d)) (d as Record<string, string>)[r.t] = r.c;
  }
  return {
    perm: { crear: puede(q, 'puede_crear_certificados'), editar: puede(q, 'puede_editar_certificados'), anular: puede(q, 'puede_anular_certificados'),
      eliminar: puede(q, 'puede_eliminar_certificados'), papelera: puede(q, 'puede_ver_papelera_certificados') || puede(q, 'puede_ver_papelera') },
    vigDefecto: await cfgNum('cert_vigencia_default_dias', 90, 1, 3650), diasPorVencer: DIAS_POR_VENCER, plantillas, idiomas,
    empresas: await sel(`SELECT id::int, coalesce(nullif(nombre_comercial, ''), nombre) AS nombre FROM ocupacional.empresas WHERE activo AND deleted_at IS NULL ORDER BY nombre`),
    medicos: await sel(`SELECT id::int, nombre, coalesce(apellido, '') AS apellido, sexo FROM clinico.medicos WHERE activo AND deleted_at IS NULL ORDER BY apellido, nombre`),
    medicoPropio: (await uno(`SELECT ${SQL_MEDICO} ${DESDE_MED} WHERE m.usuario_id = :u AND m.activo AND m.deleted_at IS NULL LIMIT 1`, { u: q.uid })) as OpcionesCert['medicoPropio'] ?? null,
  };
}

/** Autocompletar de médicos (search_medicos): nombre, apellido, ambos órdenes, exequátur o cédula; 10. */
export async function buscarMedicos(quien: Quien, q: string) {
  const b = q.trim();
  if (b.length < 2) return [];
  // Con fin-13 nace en borrador y cualquiera lo prepara; sin él se emite de una vez: solo los médicos que le autorizaron
  const mios = (await fin13Activo()) ? null : await firmables(quien);
  return sel(`SELECT ${SQL_MEDICO} ${DESDE_MED} WHERE m.activo AND m.deleted_at IS NULL AND (:todos OR m.id IN (:mios)) AND (m.nombre ILIKE :q OR m.apellido ILIKE :q OR m.nombre || ' ' || coalesce(m.apellido,'') ILIKE :q
    OR coalesce(m.apellido,'') || ' ' || m.nombre ILIKE :q OR m.exequatur ILIKE :q OR m.cedula ILIKE :q) ORDER BY m.apellido, m.nombre LIMIT 10`, { q: `%${b}%`, todos: !mios, mios: mios?.size ? [...mios] : [0] });
}

/** Autocompletar de pacientes (get_paciente_data): nombre, apellido, ambos órdenes o cédula; 12. Por id, con nacionalidad. */
export async function pacientes(q: string, id: number) {
  const C = `p.id::int, p.nombre, coalesce(p.apellido, '') AS apellido, p.cedula, p.pasaporte, p.sexo, p.nacionalidad, ${EDAD('p.fecha_nacimiento')} AS edad`;
  if (id) return { paciente: (await uno(`SELECT ${C} FROM clinico.pacientes p WHERE p.id = :id AND p.activo AND p.deleted_at IS NULL`, { id })) ?? null };
  const bp = q.trim().length < 2 ? null : buscarPaciente(q);
  if (!bp) return { resultados: [] };
  return { resultados: await sel(`SELECT ${C} FROM clinico.pacientes p WHERE p.activo AND p.deleted_at IS NULL AND ${bp.sql} ORDER BY p.apellido, p.nombre LIMIT 12`, bp.r) };
}

import type { EvalFila, OpcionesEval, PaginaEval, PestanaEval, PulsoEval } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { CLINICOS, DESDE, DIAS_REST, POR_V, TAB, conTab, filtros, nOrNull, puede, s, type Quien } from './comun';
import { clasificar } from './clasificar';
import { umbrales } from './firma';
import { sinPermisoEntrega } from '../clinico/barrera';
import { ponerCobro } from '../clinico/cobroListas';
import { buscarPaciente } from '../pacientes/buscar';

/** Lecturas de la lista (get_lista, pulso) y lo que necesita la pantalla (permisos, médicos, empresas). */
const POR = 10; // 10 por página, como el CRM
const n = async (sql: string, p: Record<string, unknown> = {}) => Number((await uno<{ n: number }>(sql, p))?.n ?? 0);

export async function lista(f0: Record<string, string | null>): Promise<PaginaEval> {
  const { where, p } = filtros(conTab(f0));
  const total = await n(`SELECT count(*)::int AS n ${DESDE} WHERE ${where}`, p);
  const pages = Math.max(1, Math.ceil(total / POR)), page = Math.min(pages, Math.max(1, Number(f0.page) || 1)), off = (page - 1) * POR;
  const rows = await sel<Record<string, unknown>>(`SELECT e.id::int, e.codigo, e.estado, to_char(e.creado_en, 'YYYY-MM-DD HH24:MI:SS') AS creado, e.dias_vigencia, e.fecha_vencimiento::text AS fv,
      ${DIAS_REST} AS dr, e.empresa_id::int, ${CLINICOS},
      p.id::int AS pid, p.nombre AS pn, coalesce(p.apellido, '') AS pa, coalesce(p.cedula, '') AS pc, coalesce(p.pasaporte, '') AS pp, coalesce(p.email, '') AS pe, coalesce(p.sexo, '') AS ps,
      nullif(trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')), '') AS medico, m.sexo AS msexo, coalesce(nullif(emp.nombre_comercial, ''), emp.nombre) AS empresa,
      (SELECT ld.id::int FROM documentos.medico_legales ld WHERE ld.evaluacion_id = e.id AND ld.deleted_at IS NULL ORDER BY ld.id DESC LIMIT 1) AS doc_id,
      EXISTS (SELECT 1 FROM clinico.notas_evolucion nt WHERE nt.evaluacion_id = e.id AND nt.deleted_at IS NULL) AS evol
    ${DESDE} LEFT JOIN clinico.medicos m ON m.id = e.medico_firma_id LEFT JOIN ocupacional.empresas emp ON emp.id = e.empresa_id
    WHERE ${where} ORDER BY e.creado_en DESC, e.id DESC LIMIT ${POR} OFFSET ${off}`, p);
  const u = await umbrales();
  const items = rows.map((r): EvalFila => ({
    id: Number(r.id), codigo: s(r.codigo), estado: s(r.estado) as EvalFila['estado'], creado: s(r.creado), dias_vigencia: nOrNull(r.dias_vigencia),
    fecha_vencimiento: (r.fv as string) ?? null, dias_restantes: nOrNull(r.dr), empresa: (r.empresa as string) ?? null, empresa_id: nOrNull(r.empresa_id),
    medico: (r.medico as string) ?? null, medico_sexo: (r.msexo as string) ?? null, clasificacion: clasificar(r, u), doc_id: nOrNull(r.doc_id), tiene_evolucion: !!r.evol,
    paciente: { id: Number(r.pid), nombre: s(r.pn), apellido: s(r.pa), cedula: s(r.pc), pasaporte: s(r.pp), sexo: s(r.ps), email: s(r.pe) },
  }));
  await ponerCobro(items, 'evaluacion'); // fin-13g
  return { items, total, page, pages, per: POR, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR) };
}

/** Pulso: cifras del día y del mes, serie de 30 días, vigencias, empresas (90 días) y el conteo de cada pestaña con los filtros. */
export async function pulso(f0: Record<string, string | null>): Promise<PulsoEval> {
  const B = `FROM clinico.evaluaciones e WHERE e.deleted_at IS NULL`;
  const k = await uno<Record<string, number>>(`SELECT
      count(*) FILTER (WHERE e.creado_en::date = current_date)::int AS hoy,
      count(*) FILTER (WHERE e.creado_en::date = current_date AND e.estado = 'finalizado')::int AS hoy_fin,
      count(*) FILTER (WHERE e.creado_en >= date_trunc('month', current_date))::int AS mes,
      count(*) FILTER (WHERE e.creado_en >= date_trunc('month', current_date) - interval '1 month' AND e.creado_en < date_trunc('month', current_date))::int AS mes_ant,
      count(*) FILTER (WHERE e.estado = 'borrador')::int AS borradores, count(*) FILTER (WHERE e.estado = 'finalizado')::int AS finalizados, count(*)::int AS total ${B}`);
  const v = await uno<Record<string, number>>(`SELECT
      count(*) FILTER (WHERE e.fecha_vencimiento > current_date + ${POR_V})::int AS vigente,
      count(*) FILTER (WHERE e.fecha_vencimiento BETWEEN current_date AND current_date + ${POR_V})::int AS por_vencer,
      count(*) FILTER (WHERE e.fecha_vencimiento < current_date)::int AS vencida, count(*) FILTER (WHERE e.fecha_vencimiento IS NULL)::int AS sin
    ${B} AND e.estado = 'finalizado'`);
  const serie = await sel<{ d: string; f: number; b: number }>(`SELECT g.d::date::text AS d,
      count(e.id) FILTER (WHERE e.estado = 'finalizado')::int AS f, count(e.id) FILTER (WHERE e.estado = 'borrador')::int AS b
    FROM generate_series(current_date - 29, current_date, interval '1 day') g(d)
    LEFT JOIN clinico.evaluaciones e ON e.deleted_at IS NULL AND e.creado_en::date = g.d::date GROUP BY g.d ORDER BY g.d`);
  const top = await sel<{ id: number; nombre: string; n: number }>(`SELECT emp.id::int, coalesce(nullif(emp.nombre_comercial, ''), emp.nombre) AS nombre, count(*)::int AS n
    FROM clinico.evaluaciones e JOIN ocupacional.empresas emp ON emp.id = e.empresa_id
    WHERE e.deleted_at IS NULL AND e.creado_en >= current_date - 90 GROUP BY 1, 2 ORDER BY n DESC LIMIT 4`);
  const base = { ...f0, tab: '', estado: '', vigencia: '' };
  const tabs = {} as Record<PestanaEval, number>;
  for (const t of Object.keys(TAB) as PestanaEval[]) {
    const { where, p } = filtros({ ...base, ...TAB[t] });
    tabs[t] = await n(`SELECT count(*)::int AS n ${DESDE} WHERE ${where}`, p);
  }
  const z = (o: Record<string, number> | null | undefined, c: string) => Number(o?.[c] ?? 0);
  return {
    kpi: { hoy: z(k, 'hoy'), hoy_fin: z(k, 'hoy_fin'), mes: z(k, 'mes'), mes_ant: z(k, 'mes_ant'), borradores: z(k, 'borradores'), finalizados: z(k, 'finalizados'), total: z(k, 'total') },
    vigencia: { vigente: z(v, 'vigente'), por_vencer: z(v, 'por_vencer'), vencida: z(v, 'vencida'), sin: z(v, 'sin') },
    serie, top_empresas: top, tabs,
  };
}

export async function opciones(q: Quien): Promise<OpcionesEval> {
  const tpl = await uno<{ id: number }>(`SELECT id::int FROM documentos.medico_legal_plantillas WHERE slug IN ('consentimiento_informado', 'consentimiento-informado')
    AND coalesce(activo, true) AND deleted_at IS NULL ORDER BY id LIMIT 1`).catch(() => null);
  return {
    perm: { crear: puede(q, 'puede_crear_evaluaciones'), eliminar: puede(q, 'puede_eliminar_evaluaciones'), empresas: puede(q, 'puede_ver_empresas'),
      papelera: puede(q, 'puede_ver_papelera'), legales: puede(q, 'puede_ver_documentos_legales'), crearLegal: puede(q, 'puede_crear_documentos_legales'), config: puede(q, 'puede_configurar_sistema'),
      entregar: !(await sinPermisoEntrega(q)), crearPaciente: puede(q, 'puede_crear_pacientes') },
    medicos: await sel(`SELECT id::int, nombre, coalesce(apellido, '') AS apellido, sexo FROM clinico.medicos WHERE coalesce(activo, true) AND deleted_at IS NULL ORDER BY apellido, nombre`),
    empresas: await sel(`SELECT id::int, coalesce(nullif(nombre_comercial, ''), nombre) AS nombre FROM ocupacional.empresas WHERE coalesce(activo, true) AND deleted_at IS NULL ORDER BY 2`),
    plantillaConsentimiento: tpl?.id ?? null,
  };
}

/** Buscar paciente para «Nueva evaluación» (nombre, apellido, ambos órdenes, cédula, pasaporte o código); 12. */
export async function pacientes(q: string) {
  const bp = q.trim().length < 2 ? null : buscarPaciente(q);
  if (!bp) return { resultados: [] };
  return { resultados: await sel(`SELECT p.id::int, p.nombre, coalesce(p.apellido, '') AS apellido, coalesce(p.cedula, '') AS cedula, coalesce(p.pasaporte, '') AS pasaporte,
      coalesce(p.codigo, '') AS codigo, coalesce(p.sexo, '') AS sexo, CASE WHEN p.fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(p.fecha_nacimiento))::int END AS edad,
      (SELECT count(*)::int FROM clinico.evaluaciones e WHERE e.paciente_id = p.id AND e.deleted_at IS NULL) AS evaluaciones,
      (SELECT json_build_object('id', e.id::int, 'codigo', e.codigo) FROM clinico.evaluaciones e WHERE e.paciente_id = p.id AND e.estado = 'solicitada' AND e.deleted_at IS NULL ORDER BY e.id DESC LIMIT 1) AS solicitada
    FROM clinico.pacientes p WHERE coalesce(p.activo, true) AND p.deleted_at IS NULL AND ${bp.sql}
    ORDER BY p.apellido, p.nombre LIMIT 12`, bp.r) };
}

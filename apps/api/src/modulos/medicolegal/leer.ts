import type { DetalleDl, FilaDl, OpcionesDlBandeja, PacienteDl, PaginaDl } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { EDAD_FIRMA, ESTADO, JOINS, codigoDoc, err, n, numDoc, puede, s, type Quien, type R } from './comun';
import { filtros } from './filtros';
import { COLS_HUELLA, huellaCorta, integro } from './huella';
import { clinicaDl, opcionesDl } from './opciones';
import { urlVerificar } from './verificar';

/** Lecturas de la bandeja (get_lista, get_doc, buscar_pacientes) y las opciones de la pantalla. */
export const COLS = `d.id::int, d.legacy_id, d.estado, ${ESTADO} AS estado_ef, to_char(d.fecha_firma AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS ff, to_char(d.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS cr, d.procedimiento,
  d.medico_id::int, d.template_id::int, d.ip_firmante, d.nombre_paciente_firmado, to_char(d.revocado_at AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS rv, d.firmante_tipo, d.firmante_nombre,
  d.firmante_parentesco, d.testigo_nombre, d.modo_firma, d.lectura_seg, t.nombre AS tipo_doc, p.id::int AS pac_id, p.nombre AS pn, coalesce(p.apellido,'') AS pa,
  coalesce(p.cedula,'') AS pc, ${EDAD_FIRMA} AS edad, coalesce(p.sexo,'') AS ps, coalesce(p.email,'') AS pe,
  trim(coalesce(m.nombre,'') || ' ' || coalesce(m.apellido,'')) AS mn, coalesce(nullif(m.cmd,''), m.exequatur, '') AS mcmd, coalesce(m.sexo,'') AS ms`;
export function fila(r: R): FilaDl {
  return {
    id: Number(r.id), codigo: codigoDoc(numDoc(r), r.ff), estado: s(r.estado), estado_ef: s(r.estado_ef) as FilaDl['estado_ef'], fecha_firma: (r.ff as string) ?? null,
    creado: (r.cr as string) ?? null, tipo_doc: s(r.tipo_doc), template_id: Number(r.template_id), pac_id: Number(r.pac_id), pac_completo: `${s(r.pn)} ${s(r.pa)}`.trim(),
    pac_cedula: s(r.pc), pac_edad: n(r.edad), pac_sexo: s(r.ps), pac_email: s(r.pe), procedimiento: s(r.procedimiento).trim(), medico_id: Number(r.medico_id) || 0,
    medico_nombre: s(r.mn), medico_cmd: s(r.mcmd), medico_sexo: s(r.ms), firmado_como: s(r.nombre_paciente_firmado),
    firmante_tipo: r.firmante_tipo === 'representante' ? 'representante' : 'paciente', firmante_nombre: s(r.firmante_nombre), firmante_parentesco: s(r.firmante_parentesco),
    tiene_testigo: !!r.testigo_nombre, modo_firma: s(r.modo_firma), lectura_seg: n(r.lectura_seg), revocado_at: (r.rv as string) ?? null, ip: s(r.ip_firmante),
  };
}
const ORDEN: Record<string, string> = { fecha_desc: 'd.fecha_firma DESC NULLS LAST, d.id DESC', fecha_asc: 'd.fecha_firma ASC, d.id ASC',
  paciente_asc: 'p.apellido ASC, p.nombre ASC, d.id DESC', tipo_asc: 't.nombre ASC, d.fecha_firma DESC' };

export async function lista(f: Record<string, string | null>): Promise<PaginaDl> {
  const per = [10, 20, 50].includes(Number(f.per)) ? Number(f.per) : 20;
  const { where, p } = filtros(f);
  const total = Number((await uno<{ c: number }>(`SELECT count(*)::int AS c ${JOINS} WHERE ${where}`, p))?.c ?? 0);
  const pages = Math.max(1, Math.ceil(total / per)), page = Math.min(pages, Math.max(1, Number(f.page) || 1)), off = (page - 1) * per;
  const rows = await sel<R>(`SELECT ${COLS} ${JOINS} WHERE ${where} ORDER BY ${ORDEN[f.orden ?? ''] ?? ORDEN.fecha_desc} LIMIT ${per} OFFSET ${off}`, p);
  const w2 = filtros(f, false);
  const conteo = { todos: 0, firmado: 0, pendiente: 0, anulado: 0, revocado: 0 };
  for (const r of await sel<{ e: string; c: number }>(`SELECT ${ESTADO} AS e, count(*)::int AS c ${JOINS} WHERE ${w2.where} GROUP BY 1`, w2.p))
    if (r.e in conteo) conteo[r.e as keyof typeof conteo] = r.c;
  conteo.todos = conteo.firmado + conteo.pendiente + conteo.anulado + conteo.revocado;
  return { documentos: rows.map(fila), total, page, pages, per, desde_n: total ? off + 1 : 0, hasta_n: total ? off + rows.length : 0, conteo };
}

/** Filas del filtro para exportar (CSV / Excel) — máx. 10 000. */
export async function filasExport(f: Record<string, string | null>) {
  const { where, p } = filtros(f);
  return (await sel<R>(`SELECT ${COLS} ${JOINS} WHERE ${where} ORDER BY d.fecha_firma DESC NULLS LAST, d.id DESC LIMIT 10000`, p)).map(fila);
}

const extracto = (h: string) => { const t = h.replace(/<(\/p|br\s*\/?|\/h\d|\/li)>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  return t.length > 260 ? `${t.slice(0, 260).trimEnd()}…` : t; };
const firmaMini = (v: unknown) => (s(v).length < 400000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s(v)) ? s(v) : '');
export const puntosPlantilla = (txt: unknown) => s(txt).split(/\r\n|\r|\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).map((l) => l.slice(0, 200)).slice(0, 8);

export async function detalle(id: number, origen: string): Promise<DetalleDl> {
  const d = await uno<R>(`SELECT ${COLS}, ${COLS_HUELLA}, d.contenido_snapshot, d.firma_paciente, d.firma_testigo, d.hash_integridad, d.firmante_cedula, d.testigo_cedula,
      d.puntos_confirmados, d.revocado_motivo, d.anulado_motivo, to_char(d.anulado_at AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS aa, d.evaluacion_id, t.puntos_confirmar ${JOINS} WHERE d.id = :id AND d.deleted_at IS NULL`, { id });
  if (!d) throw err('Documento no encontrado o en la papelera.', 404, 'no_encontrado');
  const f = fila(d), huella = d.estado !== 'pendiente' ? huellaCorta(d) : '';
  let pok: unknown = null; try { pok = JSON.parse(s(d.puntos_confirmados) || 'null'); } catch { pok = null; }
  const cl = await clinicaDl();
  return {
    ...f, eventos: await eventos(d), integro: d.estado === 'pendiente' ? null : integro(d), hash: s(d.hash_integridad), huella,
    verificar_url: huella ? urlVerificar(origen, f.codigo, huella) : '', firmante_cedula: s(d.firmante_cedula), testigo_nombre: s(d.testigo_nombre),
    testigo_cedula: s(d.testigo_cedula), puntos_ok: Array.isArray(pok) ? pok.map(String) : [], puntos_total: puntosPlantilla(d.puntos_confirmar).length,
    revocado_motivo: s(d.revocado_motivo), anulado_motivo: s(d.anulado_motivo), anulado_at: (d.aa as string) ?? null, evaluacion_id: Number(d.evaluacion_id) || 0,
    extracto: extracto(s(d.contenido_snapshot)), firma_pac: firmaMini(d.firma_paciente), firma_tes: firmaMini(d.firma_testigo), clinica: cl.comercial,
    director: { nombre: cl.director.nombre, cargo: cl.director.cargo, cmd: cl.director.cmd },
  };
}

/** Línea de tiempo; los documentos viejos se completan con lo que hay (firmado, PDF, revocado). */
async function eventos(d: R) {
  const o = (await sel<R>(`SELECT e.tipo, coalesce(e.detalle,'') AS detalle, to_char(e.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS f, coalesce(u.nombre, '') AS u FROM documentos.medico_legal_eventos e
      LEFT JOIN seguridad.usuarios u ON u.id = e.usuario_id WHERE e.doc_id = :id AND e.deleted_at IS NULL ORDER BY e.creado_en, e.id`, { id: d.id }))
    .map((e) => ({ tipo: s(e.tipo), detalle: s(e.detalle), fecha: (e.f as string) ?? null, usuario: s(e.u) }));
  const tipos = o.map((e) => e.tipo), sint: typeof o = [];
  if (!tipos.includes('firmado') && d.estado !== 'pendiente' && d.ff && d.firma_paciente) sint.push({ tipo: 'firmado', detalle: 'Firmado en pad (registro anterior a la línea de tiempo)', fecha: s(d.ff), usuario: '' });
  if (!tipos.includes('revocado') && d.rv) sint.push({ tipo: 'revocado', detalle: s(d.revocado_motivo), fecha: s(d.rv), usuario: '' });
  return sint.length ? [...sint, ...o].sort((a, b) => s(a.fecha).localeCompare(s(b.fecha))) : o;
}

/** Asistente: pacientes registrados; sin texto, los de documento más reciente y los últimos registrados. */
export async function buscarPacientes(q0: string): Promise<{ pacientes: PacienteDl[]; recientes: boolean }> {
  const q = q0.trim(), docs = `(SELECT count(*)::int FROM documentos.medico_legales x WHERE x.paciente_id = p.id AND x.deleted_at IS NULL)`;
  const base = `SELECT p.id::int, p.nombre, coalesce(p.apellido,'') AS apellido, coalesce(p.cedula,'') AS cedula,
      CASE WHEN p.fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(p.fecha_nacimiento))::int END AS edad, coalesce(p.sexo,'') AS sexo, ${docs} AS docs`;
  const porId = /^id:\d+$/.test(q) ? Number(q.slice(3)) : 0; // ?nuevo=1&patient_id=N abre el asistente con ese paciente
  const rows = porId ? await sel<R>(`${base} FROM clinico.pacientes p WHERE p.id = :id AND p.activo AND p.deleted_at IS NULL`, { id: porId })
    : q.length < 2
    ? await sel<R>(`SELECT * FROM (${base}, (SELECT max(x.id) FROM documentos.medico_legales x WHERE x.paciente_id = p.id AND x.deleted_at IS NULL) AS ult FROM clinico.pacientes p
        WHERE p.activo AND p.deleted_at IS NULL) r ORDER BY r.ult IS NULL, r.ult DESC, r.id DESC LIMIT 6`)
    : await sel<R>(`${base} FROM clinico.pacientes p WHERE p.activo AND p.deleted_at IS NULL AND (p.nombre || ' ' || coalesce(p.apellido,'') ILIKE :q
        OR coalesce(p.apellido,'') || ' ' || p.nombre ILIKE :q OR p.cedula ILIKE :q OR replace(p.cedula,'-','') ILIKE :qc) ORDER BY p.apellido, p.nombre LIMIT 8`,
      { q: `%${q.slice(0, 60)}%`, qc: q.replace(/\D/g, '').length >= 3 ? `%${q.replace(/\D/g, '')}%` : `%${q.slice(0, 60)}%` });
  return { recientes: !porId && q.length < 2, pacientes: rows.map((r) => { const c = s(r.cedula).replace(/\D/g, '');
    return { id: Number(r.id), nombre_completo: `${s(r.nombre)} ${s(r.apellido)}`.trim(), cedula: c ? `•••-${c.slice(-4)}` : '', edad: n(r.edad), sexo: s(r.sexo), docs: Number(r.docs) }; }) };
}

export async function opcionesBandeja(q: Quien): Promise<OpcionesDlBandeja> {
  const pl = await sel<R>(`SELECT id::int, nombre, slug, coalesce(descripcion,'') AS d, coalesce(palabras_clave,'') AS k, coalesce(requiere_lectura,false) AS l, puntos_confirmar
    FROM documentos.medico_legal_plantillas WHERE coalesce(activo,true) AND deleted_at IS NULL ORDER BY orden NULLS LAST, nombre`);
  return {
    perm: { crear: puede(q, 'puede_crear_documentos_legales'), eliminar: puede(q, 'puede_eliminar_documentos_legales'), plantillas: puede(q, 'puede_gestionar_plantillas_doc') },
    plantillas: pl.map((p) => ({ id: Number(p.id), nombre: s(p.nombre), slug: s(p.slug), desc: s(p.d), claves: s(p.k), lectura: !!p.l, puntos: puntosPlantilla(p.puntos_confirmar).length })),
    plantillasFiltro: await sel(`SELECT id::int, nombre FROM documentos.medico_legal_plantillas WHERE deleted_at IS NULL ORDER BY orden NULLS LAST, nombre`),
    procedimientos: await sel(`SELECT id::int, nombre FROM finanzas.items WHERE tipo_item = 'servicio' AND coalesce(activo,true) AND deleted_at IS NULL ORDER BY nombre`),
    procUsados: (await sel<{ x: string }>(`SELECT DISTINCT procedimiento AS x FROM documentos.medico_legales WHERE deleted_at IS NULL AND coalesce(procedimiento,'') <> '' ORDER BY 1`)).map((r) => r.x),
    medicos: await sel(`SELECT id::int, trim(coalesce(nombre,'') || ' ' || coalesce(apellido,'')) AS nombre, coalesce(sexo,'') AS sexo FROM clinico.medicos
      WHERE activo AND deleted_at IS NULL ORDER BY apellido, nombre`),
    pendDias: (await opcionesDl()).dl_pend_dias,
  };
}

import type { DocEditar, DocFila, ExpedienteDocs, MedDoc, MedVademecum, OpcionesDocs, PacienteDocsFila, PaginaDocs } from '@ecovita/shared';
import { sel, uno, type Cliente } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import { EDAD, JOIN_MED, SQL_MED, VENCE, err, puede, titulo, vigDefecto, type Quien } from './comun';
import { buscarPaciente } from '../pacientes/buscar';
import { ultimos } from './envio';
import { tiposDe, tiposDoc } from './tipos';
import { firmables } from '../medicos/autorizados';
import { clasificar, fmtCedula, fmtTel, hoyRd, lineas, resumen, signosLeer, vigencia } from './util';

/** Lecturas de Recetas y Órdenes (documentos, pacientes, paciente_docs, get_indicacion, buscadores). */
type F = Record<string, string | null>;
const POR = 10;

export async function opciones(q: Quien): Promise<OpcionesDocs> {
  const medicos = await sel<{ id: number; nombre: string; especialidad: string | null; usuario_id: number | null }>(`SELECT m.id::int, m.nombre || ' ' || coalesce(m.apellido, '') AS nombre,
      e.nombre AS especialidad, m.usuario_id::int FROM clinico.medicos m LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id
      WHERE m.activo AND m.deleted_at IS NULL ORDER BY m.apellido, m.nombre`);
  return {
    tipos: await tiposDoc(), medicos: medicos.map(({ usuario_id: _u, ...m }) => m), medicoDef: medicos.find((m) => m.usuario_id === q.uid)?.id ?? null, firmables: await firmables(q).then((x) => (x ? [...x] : null)), hoy: hoyRd(),
    perm: { crear: puede(q, 'puede_crear_indicaciones'), editar: puede(q, 'puede_editar_indicaciones'), eliminar: puede(q, 'puede_eliminar_indicaciones'),
      imprimir: puede(q, 'puede_imprimir_indicaciones'), restaurar: puede(q, 'puede_restaurar_indicaciones') },
    opc: { maxMeds: await cfgNum('indicacion_max_medicamentos', 30, 1, 30), pideDx: await cfgBool('indicacion_requiere_diagnostico', true),
      alertaCtrl: await cfgBool('indicacion_alerta_controlados', true), instr: (await cfgTexto('indicacion_instrucciones_default', '')).trim(), vigencia: await vigDefecto() },
  };
}

/** WHERE común: ámbito (Recetas u Órdenes), tipo, búsqueda, médico, fechas, vigencia y paciente. */
async function filtros(f: F) {
  const dias = await vigDefecto();
  const ambito = f.ambito === 'ordenes' || f.ambito === 'recetas' ? f.ambito : '';
  const tipos = await tiposDe(ambito);
  const w = ['i.deleted_at IS NULL', 'p.deleted_at IS NULL'];
  const p: Record<string, unknown> = { tipos };
  if (ambito) w.push(`coalesce(i.tipo, 'general') IN (:tipos)`);
  if (f.tipo && tipos.includes(f.tipo)) { w.push('i.tipo = :tipo'); p.tipo = f.tipo; }
  const b = (f.q ?? '').trim();
  const bp = buscarPaciente(b);
  if (bp) { w.push(`((${bp.sql}) OR i.numero_indicacion ILIKE :q)`); Object.assign(p, bp.r); p.q = `%${b}%`; }
  if (Number(f.medico) > 0) { w.push('i.medico_ref_id = :med'); p.med = Number(f.medico); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(f.desde ?? '')) { w.push('i.fecha_emision >= :desde'); p.desde = f.desde; }
  if (/^\d{4}-\d{2}-\d{2}$/.test(f.hasta ?? '')) { w.push('i.fecha_emision <= :hasta'); p.hasta = f.hasta; }
  const v = VENCE(dias), hoy = `(:hoy)::date`; p.hoy = hoyRd();
  // BTN-002: «Vigentes» es lo que vence después de 5 días, igual que la barra del Resumen (las de antes son «Vencen pronto»)
  if (f.vig === 'vigentes') w.push(`i.estado <> 'anulada' AND ${v} > ${hoy} + 5`);
  else if (f.vig === 'pronto') w.push(`i.estado <> 'anulada' AND ${v} BETWEEN ${hoy} AND ${hoy} + 5`);
  else if (f.vig === 'vencidas') w.push(`i.estado <> 'anulada' AND ${v} < ${hoy}`);
  else if (f.vig === 'anuladas') w.push(`i.estado = 'anulada'`);
  if (Number(f.pid) > 0) { w.push('i.paciente_id = :pid'); p.pid = Number(f.pid); }
  return { where: w.join(' AND '), p, dias, v };
}
/** IDs para el ZIP con los filtros de la lista (indicaciones-pdf-masivo.php ?todos=1): sin anuladas, máximo 200. */
export async function idsFiltro(f: F): Promise<{ ids: number[]; total: number }> {
  const { where, p } = await filtros(f);
  const total = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n ${DESDE} WHERE ${where} AND i.estado <> 'anulada'`, p))?.n ?? 0);
  const ids = (await sel<{ id: number }>(`SELECT i.id::int ${DESDE} WHERE ${where} AND i.estado <> 'anulada' ORDER BY i.fecha_emision DESC, i.id DESC LIMIT 200`, p)).map((r) => r.id);
  return { ids, total };
}
const paginar = (total: number, pag: unknown) => { const pages = Math.max(1, Math.ceil(total / POR)); const page = Math.min(pages, Math.max(1, Number(pag) || 1)); return { page, pages, off: (page - 1) * POR }; };
const DESDE = `FROM documentos.indicaciones i JOIN clinico.pacientes p ON p.id = i.paciente_id`;

export async function documentos(f: F): Promise<PaginaDocs<DocFila>> {
  const { where, p, dias } = await filtros(f);
  const total = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n ${DESDE} WHERE ${where}`, p))?.n ?? 0);
  const { page, pages, off } = paginar(total, f.page);
  const rows = await sel<Record<string, unknown>>(`SELECT i.id::int, i.numero_indicacion, coalesce(i.tipo, 'general') AS tipo, i.fecha_emision::text, i.fecha_vencimiento::text, i.dias_vigencia, i.estado,
      coalesce(i.veces_impresa, 0)::int AS veces, i.cuerpo, i.diagnostico, i.grupo, p.id::int AS pac_id, p.nombre AS pn, p.apellido AS pa, p.cedula AS pc, ${EDAD('p.fecha_nacimiento')} AS edad, ${SQL_MED}
    ${DESDE} ${JOIN_MED} WHERE ${where} ORDER BY i.fecha_emision DESC, i.id DESC LIMIT ${POR} OFFSET ${off}`, p);
  const meds = await medsDe(rows.map((r) => Number(r.id))), env = await ultimos(rows.map((r) => Number(r.id)));
  const items = rows.map((r): DocFila => {
    const m = meds.get(Number(r.id)) ?? [];
    return { id: Number(r.id), numero: String(r.numero_indicacion ?? ''), tipo: String(r.tipo), fecha: String(r.fecha_emision ?? ''), estado: String(r.estado ?? 'activa'),
      impresa: Number(r.veces), vig: vigencia(r, dias), diagnostico: (r.diagnostico as string) ?? null, grupo: (r.grupo as string) ?? null,
      paciente: { id: Number(r.pac_id), nombre: `${r.pn ?? ''} ${r.pa ?? ''}`.trim(), cedula: fmtCedula(r.pc), edad: r.edad == null ? null : Number(r.edad) },
      medico: `${titulo(r.msexo)} ${r.medico}`, n_meds: m.length, controlado: m.some((x) => x.es_controlado), resumen: resumen(String(r.cuerpo ?? ''), m.map((x) => x.nombre_medicamento)), envio: env.get(Number(r.id)) ?? null };
  });
  return { items, total, page, pages, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR) };
}

export async function pacientes(f: F): Promise<PaginaDocs<PacienteDocsFila>> {
  const { where, p, v } = await filtros(f);
  const total = Number((await uno<{ n: number }>(`SELECT count(DISTINCT i.paciente_id)::int AS n ${DESDE} WHERE ${where}`, p))?.n ?? 0);
  const { page, pages, off } = paginar(total, f.page);
  const rows = await sel<Record<string, unknown>>(`SELECT p.id::int, p.nombre, p.apellido, p.cedula, p.sexo, ${EDAD('p.fecha_nacimiento')} AS edad, count(*)::int AS total,
      max(i.fecha_emision)::text AS ultima, max(i.id)::int AS ultimo_id, count(*) FILTER (WHERE i.estado <> 'anulada' AND ${v} >= (:hoy)::date)::int AS vigentes,
      array_agg(coalesce(i.tipo, 'general')) AS tipos
    ${DESDE} WHERE ${where} GROUP BY p.id ORDER BY ultima DESC, ultimo_id DESC LIMIT ${POR} OFFSET ${off}`, p);
  const ult = new Map((await sel<Record<string, unknown>>(`SELECT i.id::int, coalesce(i.tipo, 'general') AS tipo, i.numero_indicacion, ${SQL_MED} FROM documentos.indicaciones i ${JOIN_MED} WHERE i.id IN (:ids)`,
    { ids: rows.length ? rows.map((r) => Number(r.ultimo_id)) : [0] })).map((x) => [Number(x.id), x]));
  const items = rows.map((r): PacienteDocsFila => {
    const conteos: Record<string, number> = {};
    for (const t of (r.tipos as string[]) ?? []) conteos[t] = (conteos[t] ?? 0) + 1;
    const u = ult.get(Number(r.ultimo_id));
    return { id: Number(r.id), nombre: `${r.nombre ?? ''} ${r.apellido ?? ''}`.trim(), cedula: fmtCedula(r.cedula), sexo: (r.sexo as string) ?? null, edad: r.edad == null ? null : Number(r.edad),
      total: Number(r.total), vigentes: Number(r.vigentes), conteos, ultima: String(r.ultima ?? ''),
      ultimo: { id: Number(r.ultimo_id), tipo: String(u?.tipo ?? 'general'), numero: String(u?.numero_indicacion ?? ''), medico: u ? `${titulo(u.msexo)} ${u.medico}` : '' } };
  });
  return { items, total, page, pages, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR) };
}

export async function medsDe(ids: number[], c?: Cliente): Promise<Map<number, MedDoc[]>> {
  const m = new Map<number, MedDoc[]>();
  if (!ids.length) return m;
  for (const x of await sel<Record<string, unknown>>(`SELECT * FROM documentos.indicacion_medicamentos WHERE indicacion_id IN (:ids) AND deleted_at IS NULL ORDER BY orden, id`, { ids }, c)) {
    const l = m.get(Number(x.indicacion_id)) ?? [];
    l.push({ vademecum_id: x.vademecum_id == null ? null : Number(x.vademecum_id), nombre_medicamento: String(x.nombre_medicamento ?? ''), principio_activo: String(x.principio_activo ?? ''),
      concentracion: String(x.concentracion ?? ''), forma_farmaceutica: String(x.forma_farmaceutica ?? ''), es_controlado: !!x.es_controlado, dosis: String(x.dosis ?? ''),
      via_administracion: String(x.via_administracion ?? ''), frecuencia: String(x.frecuencia ?? ''), duracion: String(x.duracion ?? ''), cantidad_total: String(x.cantidad_total ?? ''),
      instrucciones_esp: String(x.instrucciones_esp ?? '') });
    m.set(Number(x.indicacion_id), l);
  }
  return m;
}

export async function expediente(pid: number, ambito: string): Promise<ExpedienteDocs> {
  const p = await uno<Record<string, unknown>>(`SELECT p.id::int, p.nombre, p.apellido, p.cedula, p.sexo, p.telefono, ${EDAD('p.fecha_nacimiento')} AS edad, hc.seguro_medico, hc.numero_expediente
    FROM clinico.pacientes p LEFT JOIN clinico.historias_clinicas hc ON hc.paciente_id = p.id AND hc.deleted_at IS NULL WHERE p.id = :id AND p.deleted_at IS NULL`, { id: pid });
  if (!p) throw err('Paciente no encontrado.', 404, 'no_encontrado');
  const dias = await vigDefecto(), tipos = await tiposDe(ambito === 'ordenes' || ambito === 'recetas' ? ambito : '');
  const rows = await sel<Record<string, unknown>>(`SELECT i.id::int, i.numero_indicacion, coalesce(i.tipo, 'general') AS tipo, i.fecha_emision::text, i.fecha_vencimiento::text, i.dias_vigencia, i.estado,
      coalesce(i.veces_impresa, 0)::int AS veces, i.cuerpo, i.diagnostico, i.grupo, ${SQL_MED}
    FROM documentos.indicaciones i ${JOIN_MED} WHERE i.paciente_id = :pid AND i.deleted_at IS NULL AND coalesce(i.tipo, 'general') IN (:tipos)
    ORDER BY i.fecha_emision DESC, i.id DESC LIMIT 300`, { pid, tipos });
  const meds = await medsDe(rows.map((r) => Number(r.id))), env = await ultimos(rows.map((r) => Number(r.id)));
  const conteos: Record<string, number> = {};
  const docs = rows.map((r) => {
    conteos[String(r.tipo)] = (conteos[String(r.tipo)] ?? 0) + 1;
    const ls = lineas(String(r.cuerpo ?? '')).filter((l) => l.t !== 'h').map((l) => l.v);
    return { id: Number(r.id), numero: String(r.numero_indicacion ?? ''), tipo: String(r.tipo), fecha: String(r.fecha_emision ?? ''), estado: String(r.estado ?? 'activa'), impresa: Number(r.veces),
      vig: vigencia(r, dias), diagnostico: (r.diagnostico as string) ?? null, grupo: (r.grupo as string) ?? null, medico: `${titulo(r.msexo)} ${r.medico}`, lineas: ls.slice(0, 8), n_lineas: ls.length,
      meds: (meds.get(Number(r.id)) ?? []).map((x) => ({ n: `${x.nombre_medicamento}${x.concentracion ? ` ${x.concentracion}` : ''}`, pos: [x.dosis, x.frecuencia, x.duracion].filter(Boolean).join(' · '), ctrl: !!x.es_controlado })), envio: env.get(Number(r.id)) ?? null };
  });
  return { paciente: { id: Number(p.id), nombre: `${p.nombre ?? ''} ${p.apellido ?? ''}`.trim(), cedula: fmtCedula(p.cedula), sexo: (p.sexo as string) ?? null, edad: p.edad == null ? null : Number(p.edad),
    telefono: fmtTel(p.telefono), seguro: (p.seguro_medico as string) ?? null, expediente: (p.numero_expediente as string) ?? null }, conteos, docs };
}

export async function documento(id: number): Promise<DocEditar> {
  const r = await uno<Record<string, unknown>>(`SELECT i.*, i.fecha_emision::text AS fe, i.fecha_vencimiento::text AS fv, p.nombre AS pn, p.apellido AS pa, p.cedula AS pc, ${EDAD('p.fecha_nacimiento')} AS edad, ${SQL_MED}
    FROM documentos.indicaciones i JOIN clinico.pacientes p ON p.id = i.paciente_id ${JOIN_MED} WHERE i.id = :id AND i.deleted_at IS NULL`, { id });
  if (!r) throw err('Documento no encontrado.', 404, 'no_encontrado');
  const meds = (await medsDe([id])).get(id) ?? [];
  return { id, numero: String(r.numero_indicacion ?? ''), tipo: String(r.tipo ?? clasificar(String(r.cuerpo ?? ''), meds.length)), estado: String(r.estado ?? 'activa'),
    paciente_id: Number(r.paciente_id), paciente: `${r.pn ?? ''} ${r.pa ?? ''}`.trim(), cedula: fmtCedula(r.pc), edad: r.edad == null ? null : Number(r.edad),
    medico_id: r.medico_ref_id == null ? null : Number(r.medico_ref_id), medico: `${titulo(r.msexo)} ${r.medico}`, fecha_emision: String(r.fe ?? hoyRd()), cuerpo: String(r.cuerpo ?? ''),
    diagnostico: (r.diagnostico as string) ?? null, signos: signosLeer(r.signos), medicamentos: meds,
    vig: vigencia({ dias_vigencia: r.dias_vigencia, fecha_emision: r.fe, fecha_vencimiento: r.fv, estado: r.estado }, await vigDefecto()) };
}

export async function buscarPacientes(q: string) {
  const bp = q.trim().length < 2 ? null : buscarPaciente(q);
  if (!bp) return [];
  return (await sel<Record<string, unknown>>(`SELECT p.id::int, p.nombre, p.apellido, p.cedula, p.sexo, ${EDAD('p.fecha_nacimiento')} AS edad,
      (SELECT count(*)::int FROM documentos.indicaciones i WHERE i.paciente_id = p.id AND i.deleted_at IS NULL) AS n_docs
    FROM clinico.pacientes p WHERE p.activo AND p.deleted_at IS NULL AND ${bp.sql} ORDER BY p.apellido, p.nombre LIMIT 10`, bp.r))
    .map((r) => ({ ...r, cedula: fmtCedula(r.cedula) }));
}

export async function buscarMeds(q: string): Promise<MedVademecum[]> {
  const b = q.trim();
  if (!b) return [];
  return (await sel<Record<string, unknown>>(`SELECT id::int, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, categoria, dosis_usual, coalesce(es_controlado, false) AS es_controlado,
      via_usual, frecuencia_usual, duracion_usual FROM documentos.medicamentos WHERE coalesce(activo, true) AND deleted_at IS NULL
      AND (nombre_comercial ILIKE :q OR principio_activo ILIKE :q OR categoria ILIKE :q) ORDER BY (nombre_comercial ILIKE :ini) DESC, nombre_comercial LIMIT 12`, { q: `%${b}%`, ini: `${b}%` })) as unknown as MedVademecum[];
}

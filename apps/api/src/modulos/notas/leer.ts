import { CLAVES_VITALES, NOTAS_POR_PAGINA, evaluarVital, type FiltrosNotas, type OpcionesNotas, type OrigenBusca, type PaginaNotas } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { sanear } from '../medicolegal/plantillas';
import { COLS, DESDE, ORDEN, aFila, err, nn, puede, s, where, type Quien } from './comun';

/** Lecturas de Notas de evolución (nota-evolucion-actions.php › listar, detalle, buscar_evaluaciones). */
const POR = NOTAS_POR_PAGINA;

export async function opcionesNotas(q: Quien): Promise<OpcionesNotas> {
  const medicos = await sel<{ id: number; nombre: string }>(`SELECT mf.id::int, trim(mf.nombre || ' ' || coalesce(mf.apellido, '')) AS nombre FROM clinico.medicos mf
    WHERE mf.id IN (SELECT DISTINCT medico_firma_id FROM clinico.notas_evolucion WHERE deleted_at IS NULL AND medico_firma_id IS NOT NULL) ORDER BY mf.apellido, mf.nombre`);
  return { medicos, perm: { crear: puede(q, 'puede_crear_evaluaciones'), eliminar: puede(q, 'puede_eliminar_evaluaciones'), evaluaciones: puede(q, 'puede_ver_evaluaciones'),
    historia: puede(q, 'puede_ver_historia_clinica'), pacientes: puede(q, 'puede_ver_pacientes') } };
}

export async function listaNotas(f: FiltrosNotas, page0: number): Promise<PaginaNotas> {
  const { where: w, p } = where(f);
  const total = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n ${DESDE} WHERE ${w}`, p))?.n ?? 0);
  const pages = Math.max(1, Math.ceil(total / POR)), page = Math.min(pages, Math.max(1, page0 || 1)), off = (page - 1) * POR;
  const rows = await sel<Record<string, unknown>>(`SELECT ${COLS} ${DESDE} WHERE ${w} ORDER BY ${ORDEN[f.orden]} LIMIT ${POR} OFFSET ${off}`, p);
  // Contadores de las fichas: respetan los demás filtros e ignoran el suyo
  const a = where(f, { sinEstado: true }), b = where(f, { sinEvol: true });
  const ce = await sel<{ k: string; c: number }>(`SELECT n.estado AS k, count(*)::int AS c ${DESDE} WHERE ${a.where} GROUP BY 1`, a.p);
  const cv = await sel<{ k: string; c: number }>(`SELECT n.estado_evolucion AS k, count(*)::int AS c ${DESDE} WHERE ${b.where} AND n.estado_evolucion IN ('mejora', 'estable', 'empeora') GROUP BY 1`, b.p);
  const conteo = { todos: 0, borrador: 0, finalizado: 0, anulado: 0 };
  for (const x of ce) if (x.k in conteo) { conteo[x.k as 'borrador'] = x.c; conteo.todos += x.c; }
  const conteo_evol = { mejora: 0, estable: 0, empeora: 0 };
  for (const x of cv) conteo_evol[x.k as 'mejora'] = x.c;
  return { items: rows.map(aFila), total, page, pages, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR), conteo, conteo_evol };
}

/**
 * «Nueva nota»: evaluaciones finalizadas y consultas de Historia clínica (F1), por paciente, cédula o código (15 de cada).
 * Con `paciente`, solo las de ese paciente (desde su ficha).
 */
export async function buscarOrigenes(qs: string, paciente: number): Promise<OrigenBusca[]> {
  const q = qs.trim().slice(0, 80), p: Record<string, unknown> = { q: `%${q.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}%`, qd: `%${q}%`, pac: paciente };
  const filtro = (alias: string) => `${paciente ? `AND ${alias}.id = :pac` : ''} ${q ? `AND (sistema.sin_tildes(${alias}.nombre || ' ' || coalesce(${alias}.apellido, '')) LIKE :q OR ${alias}.cedula ILIKE :qd OR ${alias}.pasaporte ILIKE :qd` : ''}`;
  const ev = await sel<Record<string, unknown>>(`SELECT e.id::int, e.codigo, p.id::int AS pid, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS pac, coalesce(nullif(p.cedula, ''), p.pasaporte, '') AS doc,
      to_char(coalesce(e.firmado_en, e.creado_en) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS f, (SELECT count(*)::int FROM clinico.notas_evolucion n WHERE n.evaluacion_id = e.id AND n.deleted_at IS NULL) AS nn
    FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id AND p.deleted_at IS NULL
    WHERE e.deleted_at IS NULL AND e.estado = 'finalizado' ${filtro('p')}${q ? ' OR e.codigo ILIKE :qd)' : ''} ORDER BY coalesce(e.firmado_en, e.creado_en) DESC LIMIT 15`, p);
  const co = await sel<Record<string, unknown>>(`SELECT c.id::int, p.id::int AS pid, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS pac, coalesce(nullif(p.cedula, ''), p.pasaporte, '') AS doc,
      to_char(coalesce(c.fecha_consulta, c.creado_en) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS f, coalesce(c.motivo_consulta, '') AS motivo, coalesce(c.diagnostico_nombre, '') AS dx
    FROM clinico.hc_consultas c JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id AND h.deleted_at IS NULL
    JOIN clinico.pacientes p ON p.id = h.paciente_id AND p.deleted_at IS NULL
    WHERE c.estado = 'cerrada' AND c.deleted_at IS NULL ${filtro('p')}${q ? " OR 'CONS-' || c.id ILIKE :qd)" : ''} ORDER BY coalesce(c.fecha_consulta, c.creado_en) DESC LIMIT 15`, p);
  return [
    ...ev.map((r): OrigenBusca => ({ origen: 'evaluacion', id: Number(r.id), codigo: s(r.codigo), paciente_id: Number(r.pid), paciente: s(r.pac), documento: s(r.doc), fecha: s(r.f),
      detalle: Number(r.nn) ? `${r.nn} ${Number(r.nn) === 1 ? 'nota' : 'notas'} de evolución` : 'Sin notas todavía' })),
    ...co.map((r): OrigenBusca => ({ origen: 'consulta', id: Number(r.id), codigo: `CONS-${r.id}`, paciente_id: Number(r.pid), paciente: s(r.pac), documento: s(r.doc), fecha: s(r.f),
      detalle: [s(r.motivo), s(r.dx)].filter(Boolean).join(' · ').slice(0, 120) || 'Consulta de Historia clínica' })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Vista rápida (detalle): SOAP saneado, signos con interpretación, médico, adendas y estudios. */
export async function detalleNota(id: number) {
  const r = await uno<Record<string, unknown>>(`SELECT ${COLS}, n.objetivo, n.plan, n.fr, n.peso, n.glucemia, n.dolor_eva, n.proximo_control::text AS prox,
      coalesce(mf.exequatur, '') AS mexe ${DESDE} WHERE n.id = :id AND n.deleted_at IS NULL`, { id });
  if (!r) throw err('Nota no encontrada.', 404, 'no_encontrado');
  const vitales = CLAVES_VITALES.filter((k) => nn(r[k]) != null).map((k) => ({ k, valor: nn(r[k])!, ...(evaluarVital(k, nn(r[k])) ?? { estado: 'ok' as const, texto: '' }) }));
  const adendas = await sel<Record<string, unknown>>(`SELECT ad.id::int, ad.texto, ad.motivo, to_char(ad.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ad.autor_id), '') AS autor
    FROM clinico.notas_evolucion_adendas ad WHERE ad.nota_id = :id AND ad.deleted_at IS NULL ORDER BY ad.creado_en`, { id });
  return {
    fila: aFila(r), subjetivo: sanear(s(r.subjetivo)), objetivo: sanear(s(r.objetivo)), analisis: sanear(s(r.analisis)), plan: sanear(s(r.plan)),
    vitales, proximo_control: (r.prox as string) ?? null, exequatur: s(r.mexe),
    adendas: adendas.map((a) => ({ id: Number(a.id), texto: s(a.texto), motivo: s(a.motivo), fecha: s(a.fecha), autor: s(a.autor) })),
  };
}
